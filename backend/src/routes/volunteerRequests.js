const express = require('express');
const router = express.Router();
const VolunteerRequest = require('../models/VolunteerRequest');
const VolunteerProfile = require('../models/VolunteerProfile');
const Claim = require('../models/Claim');
const Donation = require('../models/Donation');
const User = require('../models/User');
const RecipientProfile = require('../models/RecipientProfile');
const Notification = require('../models/Notification');
const notificationService = require('../services/notificationService');
const realtimeSync = require('../services/realtimeSync');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// ==========================================
// 1. POST /api/volunteer-requests
// Recipient requests FoodLink volunteer assistance
// ==========================================
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      claimId,
      reason,
      customReason,
      pickupDate,
      pickupStartTime,
      pickupEndTime,
      additionalInstructions,
      contactPerson,
      contactNumber,
    } = req.body;

    if (!claimId) {
      return res.status(400).json({ message: 'Claim ID is required.' });
    }

    const validReasons = [
      'NO_REPRESENTATIVE_AVAILABLE',
      'EXISTING_VOLUNTEERS_UNAVAILABLE',
      'EMERGENCY_REQUIREMENT',
      'DISTANCE_PICKUP_ASSISTANCE',
      'OTHER',
    ];

    if (!reason || !validReasons.includes(reason)) {
      return res.status(400).json({
        message: 'A valid reason for requesting volunteer assistance is required.',
      });
    }

    if (reason === 'OTHER' && (!customReason || !customReason.trim())) {
      return res.status(400).json({
        message: 'Please provide details when selecting Other as the reason.',
      });
    }

    // Verify claim exists and belongs to recipient (or admin)
    const claim = await Claim.findById(claimId).populate('donationId');
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found.' });
    }

    const isAuthorized =
      (claim.recipientId?.equals
        ? claim.recipientId.equals(req.user._id)
        : claim.recipientId?.toString() === req.user._id?.toString()) || req.user.role === 'ADMIN';
    if (!isAuthorized) {
      return res.status(403).json({ message: 'Only the claiming recipient organization can request volunteer assistance.' });
    }

    if (!['CLAIMED', 'PICKUP_PENDING'].includes(claim.status)) {
      return res.status(400).json({
        message: `Volunteer assistance cannot be requested for a claim with status: ${claim.status}.`,
      });
    }

    // Check if active request already exists for this claim
    const existingActiveRequest = await VolunteerRequest.findOne({
      claimId: claim._id,
      status: { $in: ['REQUESTED', 'SEARCHING', 'NOTIFIED', 'ACCEPTED', 'PICKUP_PENDING'] },
    });

    if (existingActiveRequest) {
      return res.status(409).json({
        message: 'An active volunteer assistance request already exists for this claim.',
        volunteerRequest: existingActiveRequest,
      });
    }

    const donation = claim.donationId;
    if (!donation) {
      return res.status(404).json({ message: 'Donation linked with this claim was not found.' });
    }

    // Extract pickup location details
    const pickupCoords = donation.pickupLocation?.location?.coordinates || [0, 0];
    const pickupCity = donation.pickupLocation?.city || '';
    const pickupAddress = donation.pickupLocation?.address || '';

    // Search for available volunteers in proximity or matching city
    let eligibleVolunteers = [];
    const [lng, lat] = pickupCoords;

    const baseFilter = {
      status: 'AVAILABLE',
      activeAssignmentId: null,
      userId: { $ne: req.user._id },
    };

    if (lat && lng && (lat !== 0 || lng !== 0)) {
      // Find volunteers within 35 km radius using MongoDB 2dsphere centerSphere
      try {
        const radiusInRadians = 35 / 6378.1;
        eligibleVolunteers = await VolunteerProfile.find({
          ...baseFilter,
          location: {
            $geoWithin: {
              $centerSphere: [[lng, lat], radiusInRadians],
            },
          },
        }).lean();
      } catch (geoErr) {
        console.warn('Geospatial volunteer query fallback:', geoErr.message);
      }
    }

    // If no volunteers found by radius or coordinates were unavailable, match by city
    if ((!eligibleVolunteers || eligibleVolunteers.length === 0) && pickupCity) {
      eligibleVolunteers = await VolunteerProfile.find({
        ...baseFilter,
        city: { $regex: new RegExp(`^${pickupCity.trim()}`, 'i') },
      }).lean();
    }

    // If still empty, check for any available verified volunteers
    if (!eligibleVolunteers || eligibleVolunteers.length === 0) {
      eligibleVolunteers = await VolunteerProfile.find(baseFilter).limit(10).lean();
    }

    const hasVolunteers = eligibleVolunteers.length > 0;
    const requestStatus = hasVolunteers ? 'NOTIFIED' : 'NO_VOLUNTEER_AVAILABLE';
    const eligibleUserIds = eligibleVolunteers.map((v) => v.userId);

    const recipientProfile = await RecipientProfile.findOne({ userId: claim.recipientId });
    const recipientOrgName = recipientProfile?.organizationName || 'Recipient Organization';

    const volunteerRequest = await VolunteerRequest.create({
      donationId: donation._id,
      claimId: claim._id,
      recipientId: claim.recipientId,
      requestedAt: new Date(),
      reason,
      customReason: customReason?.trim() || '',
      pickupLocation: {
        address: pickupAddress,
        city: pickupCity,
        location: {
          type: 'Point',
          coordinates: pickupCoords,
        },
      },
      pickupDate: pickupDate ? new Date(pickupDate) : donation.pickupDateTime,
      pickupStartTime: pickupStartTime || '',
      pickupEndTime: pickupEndTime || '',
      additionalInstructions: additionalInstructions?.trim() || '',
      contactPerson: contactPerson?.trim() || claim.representative?.fullName || '',
      contactNumber: contactNumber?.trim() || claim.representative?.contactNumber || '',
      status: requestStatus,
      eligibleVolunteers: eligibleUserIds,
    });

    // Update claim to record volunteer collection mode
    claim.collectionMode = 'FOODLINK_VOLUNTEER';
    claim.volunteerRequestId = volunteerRequest._id;
    await claim.save();

    // Dispatch real notifications
    if (hasVolunteers) {
      for (const volUserId of eligibleUserIds) {
        notificationService.notifyVolunteerRequestAvailable(
          volunteerRequest,
          donation,
          recipientOrgName,
          volUserId
        ).catch((err) => console.error('Error notifying volunteer:', err.message));
      }
    } else {
      notificationService.notifyNoVolunteerAvailable(
        volunteerRequest,
        donation,
        claim.recipientId
      ).catch((err) => console.error('Error sending no-volunteer notification:', err.message));
    }

    // Real-time synchronization
    realtimeSync.notifyVolunteerRequestCreated(volunteerRequest._id, eligibleUserIds);
    realtimeSync.notifyNotificationUpdate(eligibleUserIds);

    return res.status(201).json({
      success: true,
      message: hasVolunteers
        ? `Volunteer request created. Notified ${eligibleUserIds.length} available volunteer${eligibleUserIds.length === 1 ? '' : 's'}.`
        : 'Volunteer request created, but no volunteer is currently available. You may still arrange your own representative.',
      volunteerRequest,
      eligibleCount: eligibleUserIds.length,
    });
  } catch (error) {
    console.error('Error creating volunteer request:', error);
    return res.status(500).json({ message: 'Failed to create volunteer request: ' + error.message });
  }
});

// ==========================================
// 2. GET /api/volunteer-requests/available
// Volunteer discovers open requests
// ==========================================
router.get('/available', requireAuth, requireRole('VOLUNTEER'), async (req, res) => {
  try {
    const volunteerProfile = await VolunteerProfile.findOne({ userId: req.user._id });
    if (!volunteerProfile) {
      return res.status(404).json({ message: 'Volunteer profile not found.' });
    }

    if (volunteerProfile.status !== 'AVAILABLE') {
      return res.status(200).json({
        availableRequests: [],
        status: volunteerProfile.status,
        message: 'You are currently offline or busy with an active assignment.',
      });
    }

    // Filter open requests not accepted and not declined by this volunteer
    const requests = await VolunteerRequest.find({
      status: { $in: ['REQUESTED', 'SEARCHING', 'NOTIFIED'] },
      assignedVolunteerId: null,
      declinedVolunteers: { $ne: req.user._id },
    })
      .populate('donationId')
      .populate('recipientId', 'name email phone')
      .sort({ requestedAt: -1 })
      .lean();

    // Enrich with recipient organization name
    const enriched = await Promise.all(
      requests.map(async (r) => {
        let recipientOrgName = '';
        if (r.recipientId?._id) {
          const recProf = await RecipientProfile.findOne({ userId: r.recipientId._id });
          recipientOrgName = recProf?.organizationName || r.recipientId.name;
        }
        return {
          ...r,
          recipientOrgName,
        };
      })
    );

    return res.status(200).json({ availableRequests: enriched });
  } catch (error) {
    console.error('Error fetching available requests:', error);
    return res.status(500).json({ message: 'Failed to fetch available requests.' });
  }
});

// ==========================================
// 3. GET /api/volunteer-requests/my
// Get requests created by recipient or assigned to volunteer
// ==========================================
router.get('/my', requireAuth, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'RECIPIENT') {
      filter.recipientId = req.user._id;
    } else if (req.user.role === 'VOLUNTEER') {
      filter.assignedVolunteerId = req.user._id;
    } else if (req.user.role === 'ADMIN') {
      // Admin gets all
    } else {
      return res.status(403).json({ message: 'Unauthorized role.' });
    }

    const requests = await VolunteerRequest.find(filter)
      .populate('donationId')
      .populate('recipientId', 'name email phone')
      .populate('assignedVolunteerId', 'name email phone')
      .sort({ requestedAt: -1 })
      .lean();

    return res.status(200).json({ requests });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch requests.' });
  }
});

// ==========================================
// 4. GET /api/volunteer-requests/:id
// Single request details
// ==========================================
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const request = await VolunteerRequest.findById(req.params.id)
      .populate('donationId')
      .populate('recipientId', 'name email phone')
      .populate('assignedVolunteerId', 'name email phone')
      .populate('claimId');

    if (!request) {
      return res.status(404).json({ message: 'Volunteer request not found.' });
    }

    return res.status(200).json({ request });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to retrieve request details.' });
  }
});

// ==========================================
// 5. POST /api/volunteer-requests/:id/accept
// Volunteer accepts assignment atomically (race-safe)
// ==========================================
router.post('/:id/accept', requireAuth, requireRole('VOLUNTEER'), async (req, res) => {
  try {
    const volunteerProfile = await VolunteerProfile.findOne({ userId: req.user._id });
    if (!volunteerProfile) {
      return res.status(404).json({ message: 'Volunteer profile not found.' });
    }

    if (volunteerProfile.activeAssignmentId) {
      return res.status(400).json({
        message: 'You already have an active assignment. Please complete your current collection first.',
      });
    }

    // Atomic race-safe status transition
    const request = await VolunteerRequest.findOneAndUpdate(
      {
        _id: req.params.id,
        status: { $in: ['REQUESTED', 'SEARCHING', 'NOTIFIED'] },
        assignedVolunteerId: null,
        declinedVolunteers: { $ne: req.user._id },
      },
      {
        status: 'ACCEPTED',
        assignedVolunteerId: req.user._id,
        acceptedAt: new Date(),
      },
      { new: true }
    ).populate('donationId');

    if (!request) {
      return res.status(409).json({
        success: false,
        code: 'VOLUNTEER_REQUEST_ALREADY_ACCEPTED',
        message: 'VOLUNTEER_REQUEST_ALREADY_ACCEPTED: This volunteer request is no longer available or was already accepted by another volunteer.',
      });
    }

    // Update volunteer profile to BUSY with active assignment
    volunteerProfile.status = 'BUSY';
    volunteerProfile.activeAssignmentId = request._id;
    await volunteerProfile.save();

    // Update claim with volunteer as the acting representative
    const claim = await Claim.findById(request.claimId);
    if (claim) {
      claim.collectionMode = 'FOODLINK_VOLUNTEER';
      claim.volunteerId = req.user._id;
      claim.representative = {
        fullName: volunteerProfile.fullName || req.user.name,
        contactNumber: volunteerProfile.phone || req.user.phone,
        role: 'FoodLink Volunteer',
        vehicleNumber: '',
      };
      await claim.save();

      // Send notifications to recipient and donor
      notificationService.notifyVolunteerAssigned(
        request,
        request.donationId,
        request.recipientId,
        claim.donorId,
        volunteerProfile.fullName || req.user.name
      ).catch((err) => console.error('Error dispatching volunteer assigned notifications:', err.message));
    }

    // Remove related volunteer notifications for this request from all OTHER volunteers' dashboards
    await Notification.deleteMany({
      relatedEntityType: 'VOLUNTEER_REQUEST',
      relatedEntityId: request._id,
      type: { $in: ['VOLUNTEER_REQUEST_AVAILABLE', 'VOLUNTEER_PICKUP_PENDING'] },
      userId: { $ne: req.user._id },
    }).catch((err) => console.warn('Failed to clean up other volunteer notifications:', err.message));

    // Real-time synchronization broadcast across all connected clients
    realtimeSync.notifyVolunteerRequestAccepted(request._id, req.user._id);
    realtimeSync.notifyNotificationUpdate();

    return res.status(200).json({
      success: true,
      message: 'You have accepted the collection assignment.',
      request,
      claim,
    });
  } catch (error) {
    console.error('Error accepting volunteer request:', error);
    const isAlreadyAccepted = error.code === 'VOLUNTEER_REQUEST_ALREADY_ACCEPTED' || error.status === 409;
    return res.status(error.status || 500).json({
      success: false,
      code: error.code || (isAlreadyAccepted ? 'VOLUNTEER_REQUEST_ALREADY_ACCEPTED' : 'ACCEPT_FAILED'),
      message: error.message || 'Failed to accept request.',
    });
  }
});

// ==========================================
// 6. POST /api/volunteer-requests/:id/decline
// Volunteer declines an open request
// ==========================================
router.post('/:id/decline', requireAuth, requireRole('VOLUNTEER'), async (req, res) => {
  try {
    const request = await VolunteerRequest.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { declinedVolunteers: req.user._id } },
      { new: true }
    );

    if (!request) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Assignment declined.',
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to decline request.' });
  }
});

// ==========================================
// 7. POST /api/volunteer-requests/:id/cancel
// Recipient or admin cancels volunteer request
// ==========================================
router.post('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const request = await VolunteerRequest.findById(req.params.id).populate('donationId');
    if (!request) {
      return res.status(404).json({ message: 'Volunteer request not found.' });
    }

    const isAuthorized =
      (request.recipientId?.equals
        ? request.recipientId.equals(req.user._id)
        : request.recipientId?.toString() === req.user._id?.toString()) || req.user.role === 'ADMIN';
    if (!isAuthorized) {
      return res.status(403).json({ message: 'Unauthorized to cancel this request.' });
    }

    if (['COLLECTED', 'COMPLETED', 'CANCELLED'].includes(request.status)) {
      return res.status(400).json({
        message: `Cannot cancel a request that is already ${request.status}.`,
      });
    }

    const previouslyAssignedVolunteerId = request.assignedVolunteerId;

    request.status = 'CANCELLED';
    request.cancelledAt = new Date();
    await request.save();

    // Release volunteer if one was assigned
    if (previouslyAssignedVolunteerId) {
      await VolunteerProfile.findOneAndUpdate(
        { userId: previouslyAssignedVolunteerId },
        { status: 'AVAILABLE', activeAssignmentId: null }
      );

      notificationService.notifyVolunteerCancelled(
        request,
        request.donationId,
        previouslyAssignedVolunteerId
      ).catch((err) => console.error('Error notifying volunteer of cancellation:', err.message));
    }

    // Reset claim back to default Mode A (Recipient's Own Representative)
    const claim = await Claim.findById(request.claimId);
    if (claim) {
      claim.collectionMode = 'RECIPIENT_REPRESENTATIVE';
      claim.volunteerId = null;
      claim.volunteerRequestId = null;
      await claim.save();
    }

    // Clean up available notifications and broadcast removal
    await Notification.deleteMany({
      relatedEntityType: 'VOLUNTEER_REQUEST',
      relatedEntityId: request._id,
      type: 'VOLUNTEER_REQUEST_AVAILABLE',
    }).catch((err) => console.warn('Notification cleanup on cancel error:', err.message));

    realtimeSync.notifyVolunteerRequestAccepted(request._id);
    realtimeSync.notifyNotificationUpdate();

    return res.status(200).json({
      success: true,
      message: 'Volunteer request cancelled. Claim reverted to Recipient Representative mode.',
      request,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to cancel volunteer request: ' + error.message });
  }
});

module.exports = router;
