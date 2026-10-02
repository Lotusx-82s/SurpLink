const express = require('express');
const router = express.Router();
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const Checklist = require('../models/Checklist');
const CollectionRecord = require('../models/CollectionRecord');
const VolunteerRequest = require('../models/VolunteerRequest');
const VolunteerProfile = require('../models/VolunteerProfile');
const Notification = require('../models/Notification');
const notificationService = require('../services/notificationService');
const { requireAuth } = require('../middleware/auth');
const { withTransaction } = require('../utils/transaction');

// POST /api/collections/verify-checklist
// Representative reviews donor checklist and records on-site verification
router.post('/verify-checklist', requireAuth, async (req, res) => {
  try {
    const { claimId, items, representativeName, representativeContact, notes } = req.body;
    if (!claimId) {
      return res.status(400).json({ message: 'Claim ID is required.' });
    }

    const checklist = await Checklist.findOne({ claimId });
    if (!checklist) {
      return res.status(404).json({ message: 'Checklist not found for this claim.' });
    }

    if (Array.isArray(items)) {
      checklist.items = items;
    }

    const allMandatoryChecked = checklist.items
      .filter((i) => i.isMandatory)
      .every((i) => i.verifiedByRepresentative);

    checklist.isCompleted = allMandatoryChecked;
    checklist.verifiedAt = new Date();
    checklist.verifiedBy = {
      representativeName: representativeName || 'Recipient Representative',
      representativeContact: representativeContact || '',
    };

    await checklist.save();

    return res.status(200).json({
      success: true,
      message: 'Checklist verification recorded.',
      checklist,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update checklist: ' + error.message });
  }
});

// POST /api/collections/confirm-qr
// QR confirmation verifying active claim, donor, recipient, window, and duplicate prevention
router.post('/confirm-qr', requireAuth, async (req, res) => {
  try {
    const { qrSecurityToken, beneficiariesServedEstimate, notes, finalizeComplete } = req.body;
    if (!qrSecurityToken || !qrSecurityToken.trim()) {
      return res.status(400).json({ message: 'QR security token is required.' });
    }

    const token = qrSecurityToken.trim();

    // 1. Verify claim exists
    const claim = await Claim.findOne({ qrSecurityToken: token })
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .populate('recipientId', 'name email phone');

    if (!claim) {
      return res.status(404).json({ message: 'Invalid QR code. No matching claim found.' });
    }

    // 2. DUPLICATE PROTECTION: A QR cannot be successfully used twice
    const existingRecord = await CollectionRecord.findOne({
      $or: [
        { claimId: claim._id },
        { qrSecurityToken: token },
        { verificationReference: token },
      ],
    });

    if (existingRecord || claim.status === 'COLLECTED') {
      return res.status(400).json({
        message: 'This collection has already been confirmed.',
        alreadyCollected: true,
        collectionRecord: existingRecord,
      });
    }

    // 3. Verify claim is active
    if (!['CLAIMED', 'PICKUP_PENDING'].includes(claim.status)) {
      return res.status(400).json({
        message: `This claim is no longer active (current status: ${claim.status}).`,
      });
    }

    // 4. Verify correct donation
    if (!claim.donationId) {
      return res.status(404).json({ message: 'Donation associated with this claim not found.' });
    }

    // 5. Verify authorization (Donor, Recipient, Assigned Volunteer, or Admin)
    const isAuthorized =
      claim.donorId._id.equals(req.user._id) ||
      claim.recipientId._id.equals(req.user._id) ||
      (claim.volunteerId && claim.volunteerId.equals(req.user._id)) ||
      req.user.role === 'ADMIN';

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Unauthorized QR confirmation attempt.' });
    }

    // 6. Verify collection window validity (replays / expired safe window)
    const now = new Date();
    if (claim.donationId.availableUntilDateTime && now > new Date(claim.donationId.availableUntilDateTime)) {
      claim.status = 'EXPIRED';
      await claim.save();
      await Donation.findByIdAndUpdate(claim.donationId._id, { status: 'EXPIRED' });
      return res.status(400).json({ message: 'Collection window for this food has expired.' });
    }

    // Retrieve checklist inspection
    const checklist = await Checklist.findOne({ claimId: claim._id });
    const itemsChecked = checklist?.items?.filter((i) => i.verifiedByRepresentative).length || 0;
    const totalItems = checklist?.items?.length || 0;

    // 7. Atomic transaction executing all related record transitions consistently
    const targetDonationStatus = finalizeComplete ? 'COMPLETED' : 'COLLECTED';

    const collectionRecord = await withTransaction(async (session) => {
      const queryOpt = session ? { session } : {};

      // In-transaction duplicate prevention
      const existingInTx = await CollectionRecord.findOne(
        {
          $or: [
            { claimId: claim._id },
            { qrSecurityToken: token },
            { verificationReference: token },
          ],
        },
        null,
        queryOpt
      );

      if (existingInTx) {
        const error = new Error('This collection has already been confirmed.');
        error.status = 400;
        error.alreadyCollected = true;
        error.collectionRecord = existingInTx;
        throw error;
      }

      // Create CollectionRecord
      const [record] = await CollectionRecord.create(
        [
          {
            donationId: claim.donationId._id,
            claimId: claim._id,
            donorId: claim.donorId._id,
            recipientId: claim.recipientId._id,
            collectionMode: claim.collectionMode || 'RECIPIENT_REPRESENTATIVE',
            volunteerId: claim.volunteerId || null,
            volunteerRequestId: claim.volunteerRequestId || null,
            verificationReference: token,
            qrSecurityToken: token,
            collectedAt: now,
            representative: {
              representativeName: claim.representative?.fullName || 'Recipient Representative',
              representativeContact: claim.representative?.contactNumber || '',
              vehicleNumber: claim.representative?.vehicleNumber || '',
            },
            checklistAcknowledgement: {
              verified: true,
              verifiedAt: now,
              verifiedBy: claim.representative?.fullName || 'Recipient Representative',
              itemsCheckedCount: itemsChecked,
              totalItemsCount: totalItems,
              notes: notes?.trim() || '',
            },
            quantityCollected: claim.donationId.quantity,
            unit: claim.donationId.unit,
            beneficiariesServedEstimate: parseInt(beneficiariesServedEstimate, 10) || claim.donationId.quantity,
          },
        ],
        queryOpt
      );

      // Transition Claim to COLLECTED and mark QR code as permanently USED
      await Claim.findByIdAndUpdate(
        claim._id,
        {
          status: 'COLLECTED',
          qrStatus: 'USED',
          qrUsedAt: now,
          qrUsedBy: req.user._id,
          qrVerificationReference: token,
        },
        queryOpt
      );

      // If volunteer collection, update VolunteerRequest and VolunteerProfile
      if (claim.volunteerRequestId) {
        await VolunteerRequest.findByIdAndUpdate(
          claim.volunteerRequestId,
          {
            status: 'COLLECTED',
            completedAt: now,
          },
          queryOpt
        );
      }
      if (claim.volunteerId) {
        await VolunteerProfile.findOneAndUpdate(
          { userId: claim.volunteerId },
          {
            $inc: { completedAssignments: 1 },
            $set: { status: 'AVAILABLE', activeAssignmentId: null },
          },
          queryOpt
        );
      }

      // Update Donation status
      await Donation.findByIdAndUpdate(
        claim.donationId._id,
        {
          status: targetDonationStatus,
        },
        queryOpt
      );

      return record;
    });

    // Notify volunteer if assigned
    if (claim.volunteerId) {
      notificationService.notifyVolunteerCollectionCompleted(
        claim.volunteerId,
        claim.donationId,
        collectionRecord
      ).catch((err) => {
        console.error('Failed to dispatch volunteer collection completed notification:', err.message);
      });
    }

    // 9. Dual Real Notifications for Collection Completion
    notificationService.notifyCollectionConfirmed(
      claim,
      claim.donationId,
      collectionRecord,
      claim.representative?.fullName
    ).catch((err) => {
      console.error('Failed to dispatch collection confirmed notifications:', err.message);
    });

    return res.status(200).json({
      success: true,
      message: 'Collection verified and completed successfully.',
      collectionRecord,
      donationStatus: targetDonationStatus,
    });
  } catch (error) {
    console.error('Error confirming QR collection:', error);
    if (error.alreadyCollected) {
      return res.status(400).json({
        message: error.message,
        alreadyCollected: true,
        collectionRecord: error.collectionRecord,
      });
    }
    return res.status(error.status || 500).json({ message: 'Collection verification failed: ' + error.message });
  }
});

// GET /api/collections/token-info/:token
// Preview claim, donation, representative, and duplicate protection status
router.get('/token-info/:token', requireAuth, async (req, res) => {
  try {
    const token = req.params.token.trim();
    const claim = await Claim.findOne({ qrSecurityToken: token })
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .populate('recipientId', 'name email phone');

    if (!claim) {
      return res.status(404).json({ message: 'Invalid QR code. No matching claim found.' });
    }

    const isAuthorized =
      claim.donorId._id.equals(req.user._id) ||
      claim.recipientId._id.equals(req.user._id) ||
      (claim.volunteerId && claim.volunteerId.equals(req.user._id)) ||
      req.user.role === 'ADMIN';

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Unauthorized QR code access.' });
    }

    const existingRecord = await CollectionRecord.findOne({
      $or: [
        { claimId: claim._id },
        { qrSecurityToken: token },
        { verificationReference: token },
      ],
    });

    const isAlreadyCollected = Boolean(existingRecord || claim.status === 'COLLECTED');
    const checklist = await Checklist.findOne({ claimId: claim._id });

    return res.status(200).json({
      success: true,
      claim: {
        _id: claim._id,
        status: claim.status,
        expectedPickupTime: claim.expectedPickupTime,
        scheduledPickupTime: claim.scheduledPickupTime,
        representative: claim.representative,
        representativeName: claim.representative?.fullName || 'Recipient Representative',
        representativeContact: claim.representative?.contactNumber || '',
        vehicleNumber: claim.representative?.vehicleNumber || '',
        notes: claim.notes,
        recipient: claim.recipientId,
        donor: claim.donorId,
        donation: claim.donationId,
      },
      isAlreadyCollected,
      alreadyCollectedMessage: isAlreadyCollected ? 'This collection has already been confirmed.' : null,
      checklist,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to inspect QR token: ' + error.message });
  }
});

// POST /api/collections/:id/complete
// Backend-controlled final confirmation: Donation -> COMPLETED
router.post('/:id/complete', requireAuth, async (req, res) => {
  try {
    const record = await CollectionRecord.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ message: 'Collection record not found.' });
    }

    const isAuthorized =
      record.donorId.equals(req.user._id) ||
      record.recipientId.equals(req.user._id) ||
      req.user.role === 'ADMIN';

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Unauthorized to finalize completion.' });
    }

    // Backend-controlled state transition
    await Donation.findByIdAndUpdate(record.donationId, {
      status: 'COMPLETED',
    });

    return res.status(200).json({
      success: true,
      message: 'Donation state transitioned to COMPLETED.',
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to complete donation: ' + error.message });
  }
});

// GET /api/collections/history
router.get('/history', requireAuth, async (req, res) => {
  try {
    const filter =
      req.user.role === 'DONOR'
        ? { donorId: req.user._id }
        : req.user.role === 'RECIPIENT'
        ? { recipientId: req.user._id }
        : {};

    const records = await CollectionRecord.find(filter)
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .populate('recipientId', 'name email phone')
      .sort({ collectedAt: -1 });

    return res.status(200).json({ records });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to retrieve collection history.' });
  }
});

module.exports = router;
