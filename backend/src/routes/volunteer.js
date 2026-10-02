const express = require('express');
const router = express.Router();
const VolunteerProfile = require('../models/VolunteerProfile');
const VolunteerRequest = require('../models/VolunteerRequest');
const Claim = require('../models/Claim');
const Donation = require('../models/Donation');
const Checklist = require('../models/Checklist');
const CollectionRecord = require('../models/CollectionRecord');
const RecipientProfile = require('../models/RecipientProfile');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// All endpoints in this router require authentication and VOLUNTEER role
router.use(requireAuth);
router.use(requireRole('VOLUNTEER'));

// ==========================================
// 1. GET /api/volunteer/dashboard
// ==========================================
router.get('/dashboard', async (req, res) => {
  try {
    const profile = await VolunteerProfile.findOne({ userId: req.user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Volunteer profile not found.' });
    }

    let activeAssignment = null;
    let activeChecklist = null;

    if (profile.activeAssignmentId) {
      activeAssignment = await VolunteerRequest.findById(profile.activeAssignmentId)
        .populate('donationId')
        .populate('recipientId', 'name email phone')
        .populate('claimId')
        .lean();

      if (activeAssignment?.claimId?._id) {
        activeChecklist = await Checklist.findOne({ claimId: activeAssignment.claimId._id }).lean();
        if (activeAssignment.recipientId?._id) {
          const recProf = await RecipientProfile.findOne({ userId: activeAssignment.recipientId._id });
          activeAssignment.recipientOrgName = recProf?.organizationName || activeAssignment.recipientId.name;
        }
      }
    }

    // Count available requests in system that volunteer can claim
    const availableRequestsCount = await VolunteerRequest.countDocuments({
      status: { $in: ['REQUESTED', 'SEARCHING', 'NOTIFIED'] },
      assignedVolunteerId: null,
      declinedVolunteers: { $ne: req.user._id },
    });

    // Compute real metrics from completed collection records
    const completedRecords = await CollectionRecord.find({ volunteerId: req.user._id });
    const totalCollectedKg = completedRecords.reduce((sum, r) => sum + (Number(r.quantityCollected) || 0), 0);
    const totalBeneficiaries = completedRecords.reduce((sum, r) => sum + (Number(r.beneficiariesServedEstimate) || 0), 0);

    return res.status(200).json({
      profile,
      activeAssignment,
      activeChecklist,
      availableRequestsCount,
      stats: {
        completedAssignments: profile.completedAssignments || completedRecords.length,
        totalCollectedKg,
        totalBeneficiaries,
      },
    });
  } catch (error) {
    console.error('Error loading volunteer dashboard:', error);
    return res.status(500).json({ message: 'Failed to load volunteer dashboard.' });
  }
});

// ==========================================
// 2. GET /api/volunteer/history
// Completed assignments
// ==========================================
router.get('/history', async (req, res) => {
  try {
    const records = await CollectionRecord.find({ volunteerId: req.user._id })
      .populate('donationId')
      .populate('recipientId', 'name email phone')
      .populate('donorId', 'name email phone')
      .populate('claimId')
      .sort({ collectedAt: -1 })
      .lean();

    return res.status(200).json({ history: records });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch collection history.' });
  }
});

// ==========================================
// 3. GET /api/volunteer/profile
// ==========================================
router.get('/profile', async (req, res) => {
  try {
    const profile = await VolunteerProfile.findOne({ userId: req.user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Volunteer profile not found.' });
    }
    return res.status(200).json({ profile, user: req.user });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load profile.' });
  }
});

// ==========================================
// 4. PUT /api/volunteer/profile
// Update profile settings
// ==========================================
router.put('/profile', async (req, res) => {
  try {
    const profile = await VolunteerProfile.findOne({ userId: req.user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Volunteer profile not found.' });
    }

    const {
      fullName,
      phone,
      city,
      address,
      serviceRadius,
      transportationCapability,
      availableDays,
      availableTimeSlots,
      emergencyContact,
      latitude,
      longitude,
    } = req.body;

    if (fullName && fullName.trim()) {
      profile.fullName = fullName.trim();
      await User.findByIdAndUpdate(req.user._id, { name: fullName.trim() });
    }

    if (phone && phone.trim()) {
      profile.phone = phone.trim();
      await User.findByIdAndUpdate(req.user._id, { phone: phone.trim() });
    }

    if (city !== undefined) profile.city = city.trim();
    if (address !== undefined) profile.address = address.trim();
    if (serviceRadius !== undefined) profile.serviceRadius = Number(serviceRadius) || 15;
    if (transportationCapability) profile.transportationCapability = transportationCapability;
    if (Array.isArray(availableDays)) profile.availableDays = availableDays;
    if (Array.isArray(availableTimeSlots)) profile.availableTimeSlots = availableTimeSlots;

    if (emergencyContact && typeof emergencyContact === 'object') {
      profile.emergencyContact = {
        name: emergencyContact.name?.trim() || '',
        phone: emergencyContact.phone?.trim() || '',
      };
    }

    if (latitude !== undefined && longitude !== undefined) {
      profile.location = {
        type: 'Point',
        coordinates: [parseFloat(longitude) || 0, parseFloat(latitude) || 0],
      };
    }

    await profile.save();

    return res.status(200).json({
      success: true,
      message: 'Volunteer profile updated successfully.',
      profile,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update profile: ' + error.message });
  }
});

// ==========================================
// 5. PUT /api/volunteer/availability
// Toggle status: AVAILABLE, BUSY, OFFLINE
// ==========================================
router.put('/availability', async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['AVAILABLE', 'OFFLINE'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Status must be AVAILABLE or OFFLINE.' });
    }

    const profile = await VolunteerProfile.findOne({ userId: req.user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Volunteer profile not found.' });
    }

    if (status === 'OFFLINE' && profile.activeAssignmentId) {
      return res.status(400).json({
        message: 'You have an active assignment. Please complete or transfer the collection before going offline.',
      });
    }

    profile.status = status;
    await profile.save();

    return res.status(200).json({
      success: true,
      message: `Availability updated to ${status}.`,
      status: profile.status,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update availability.' });
  }
});

module.exports = router;
