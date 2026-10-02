const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const Checklist = require('../models/Checklist');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// POST /api/claims (Recipient claims food atomically)
router.post('/', requireAuth, requireRole('RECIPIENT'), async (req, res) => {
  try {
    const { donationId, representative, expectedPickupTime, notes } = req.body;

    if (!donationId || !representative || !representative.fullName || !representative.contactNumber) {
      return res.status(400).json({
        message: 'Donation ID and representative details (full name & contact) are required.',
      });
    }

    // Atomic race-safe status transition
    const donation = await Donation.findOneAndUpdate(
      { _id: donationId, status: 'AVAILABLE' },
      {
        status: 'CLAIMED',
        claimedBy: req.user._id,
        claimedAt: new Date(),
      },
      { new: true }
    );

    if (!donation) {
      return res.status(409).json({
        message: 'This food listing is no longer available or was claimed by another organization.',
      });
    }

    // Generate unique secure QR security token
    const qrSecurityToken = crypto.randomBytes(24).toString('hex');

    const claim = await Claim.create({
      donationId: donation._id,
      recipientId: req.user._id,
      donorId: donation.donorId,
      status: 'CLAIMED',
      representative: {
        fullName: representative.fullName,
        contactNumber: representative.contactNumber,
        governmentIdType: representative.governmentIdType || '',
        governmentIdNumber: representative.governmentIdNumber || '',
        vehicleNumber: representative.vehicleNumber || '',
      },
      expectedPickupTime: expectedPickupTime || donation.pickupDateTime,
      qrSecurityToken,
      notes: notes || '',
    });

    // Initialize Checklist
    const checklistItems = (donation.donorChecklist || []).map((ch) => ({
      item: ch.item,
      isMandatory: ch.isMandatory !== false,
      verifiedByRepresentative: false,
    }));

    await Checklist.create({
      donationId: donation._id,
      claimId: claim._id,
      items: checklistItems,
    });

    // Create Notification for the Donor
    await Notification.create({
      userId: donation.donorId,
      title: 'Food Claimed',
      message: `Your donation "${donation.foodName}" has been claimed. Recipient representative ${representative.fullName} will arrive for pickup.`,
      type: 'FOOD_CLAIMED',
      relatedEntityId: donation._id,
    });

    // Create Notification for the Recipient
    await Notification.create({
      userId: req.user._id,
      title: 'Claim Confirmed',
      message: `You successfully claimed "${donation.foodName}". Your representative ${representative.fullName} has been assigned for pickup.`,
      type: 'CLAIM_CONFIRMED',
      relatedEntityId: donation._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Food claimed successfully. Recipient representative assigned.',
      claim,
    });
  } catch (error) {
    console.error('Error claiming food:', error);
    return res.status(500).json({ message: 'Claim failed: ' + error.message });
  }
});

// GET /api/claims/my (Recipient's claims)
router.get('/my', requireAuth, requireRole('RECIPIENT'), async (req, res) => {
  try {
    const claims = await Claim.find({ recipientId: req.user._id })
      .populate('donationId')
      .populate('donorId', 'email phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({ claims });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch claims.' });
  }
});

// GET /api/claims/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .populate('donationId')
      .populate('recipientId', 'email phone')
      .populate('donorId', 'email phone');

    if (!claim) {
      return res.status(404).json({ message: 'Claim not found.' });
    }

    // Only donor, recipient, or admin can access
    const isOwner =
      claim.recipientId._id.equals(req.user._id) ||
      claim.donorId._id.equals(req.user._id) ||
      req.user.role === 'ADMIN';

    if (!isOwner) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const checklist = await Checklist.findOne({ claimId: claim._id });

    return res.status(200).json({ claim, checklist });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch claim.' });
  }
});

module.exports = router;
