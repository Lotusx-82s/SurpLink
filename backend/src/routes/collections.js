const express = require('express');
const router = express.Router();
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const Checklist = require('../models/Checklist');
const CollectionRecord = require('../models/CollectionRecord');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');

// POST /api/collections/verify-checklist
// Representative or donor marks checklist items as verified
router.post('/verify-checklist', requireAuth, async (req, res) => {
  try {
    const { claimId, items, representativeName, representativeContact } = req.body;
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
      message: 'Checklist updated.',
      checklist,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update checklist: ' + error.message });
  }
});

// POST /api/collections/confirm-qr
// Donor or recipient scans and submits QR token to confirm physical collection
router.post('/confirm-qr', requireAuth, async (req, res) => {
  try {
    const { qrSecurityToken, beneficiariesServedEstimate } = req.body;
    if (!qrSecurityToken) {
      return res.status(400).json({ message: 'QR security token is required.' });
    }

    // Verify token exists and is valid
    const claim = await Claim.findOne({ qrSecurityToken })
      .populate('donationId')
      .populate('donorId')
      .populate('recipientId');

    if (!claim) {
      return res.status(404).json({ message: 'Invalid QR code. No matching claim found.' });
    }

    // Prevent duplicate QR use
    const existingRecord = await CollectionRecord.findOne({ claimId: claim._id });
    if (existingRecord) {
      return res.status(400).json({ message: 'This QR code has already been used and recorded.' });
    }

    // Authorization check: must be either the donor, the recipient, or admin
    const isAuthorized =
      claim.donorId._id.equals(req.user._id) ||
      claim.recipientId._id.equals(req.user._id) ||
      req.user.role === 'ADMIN';

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Unauthorized QR confirmation attempt.' });
    }

    // Check checklist completion
    const checklist = await Checklist.findOne({ claimId: claim._id });
    const isChecklistOk = checklist ? checklist.isCompleted : true;

    // Record collection
    const collectionRecord = await CollectionRecord.create({
      donationId: claim.donationId._id,
      claimId: claim._id,
      donorId: claim.donorId._id,
      recipientId: claim.recipientId._id,
      qrSecurityToken,
      collectedAt: new Date(),
      representative: claim.representative,
      checklistVerified: isChecklistOk,
      quantityCollected: claim.donationId.quantity,
      unit: claim.donationId.unit,
      beneficiariesServedEstimate: parseInt(beneficiariesServedEstimate, 10) || 0,
    });

    // Update claim and donation statuses
    claim.status = 'COLLECTED';
    await claim.save();

    await Donation.findByIdAndUpdate(claim.donationId._id, {
      status: 'COLLECTED',
    });

    // Send notifications to both parties
    await Notification.create({
      userId: claim.donorId._id,
      title: 'Collection Confirmed',
      message: `Surplus food "${claim.donationId.foodName}" has been successfully handed over and confirmed.`,
      type: 'COLLECTION_CONFIRMED',
      relatedEntityId: claim.donationId._id,
    });

    await Notification.create({
      userId: claim.recipientId._id,
      title: 'Collection Completed',
      message: `Representative ${claim.representative.fullName} successfully collected "${claim.donationId.foodName}".`,
      type: 'COLLECTION_CONFIRMED',
      relatedEntityId: claim.donationId._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Collection verified and completed successfully.',
      collectionRecord,
    });
  } catch (error) {
    console.error('Error confirming QR collection:', error);
    return res.status(500).json({ message: 'Collection verification failed: ' + error.message });
  }
});

// GET /api/collections/history (For user's collected records)
router.get('/history', requireAuth, async (req, res) => {
  try {
    const filter = req.user.role === 'DONOR'
      ? { donorId: req.user._id }
      : req.user.role === 'RECIPIENT'
      ? { recipientId: req.user._id }
      : {};

    const records = await CollectionRecord.find(filter)
      .populate('donationId')
      .populate('donorId', 'email phone')
      .populate('recipientId', 'email phone')
      .sort({ collectedAt: -1 });

    return res.status(200).json({ records });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to retrieve collection history.' });
  }
});

module.exports = router;
