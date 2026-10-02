const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const QRCode = require('qrcode');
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

    const now = new Date();

    // Atomic race-safe status transition preventing double claims
    const donation = await Donation.findOneAndUpdate(
      {
        _id: donationId,
        status: 'AVAILABLE',
        bestBeforeDateTime: { $gt: now },
        availableUntilDateTime: { $gt: now },
      },
      {
        status: 'CLAIMED',
        claimedBy: req.user._id,
        claimedAt: now,
      },
      { new: true }
    );

    if (!donation) {
      return res.status(409).json({
        message: 'This food listing is no longer available or was claimed by another organization.',
      });
    }

    // Generate unique cryptographically secure QR security token
    const qrSecurityToken = crypto.randomBytes(24).toString('hex');

    const scheduledTime = expectedPickupTime ? new Date(expectedPickupTime) : donation.pickupDateTime;

    const claim = await Claim.create({
      donationId: donation._id,
      recipientId: req.user._id,
      donorId: donation.donorId,
      status: 'CLAIMED',
      representative: {
        fullName: representative.fullName.trim(),
        contactNumber: representative.contactNumber.trim(),
        governmentIdType: representative.governmentIdType?.trim() || '',
        governmentIdNumber: representative.governmentIdNumber?.trim() || '',
        vehicleNumber: representative.vehicleNumber?.trim() || '',
      },
      expectedPickupTime: scheduledTime,
      scheduledPickupTime: scheduledTime,
      qrSecurityToken,
      notes: notes?.trim() || '',
    });

    // Initialize Checklist copying donor's handling affirmations for on-site inspection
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
      message: `Your surplus food donation "${donation.foodName}" has been claimed. Representative ${representative.fullName} will arrive for pickup.`,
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

// GET /api/claims/my (Recipient's claims with QR codes)
router.get('/my', requireAuth, requireRole('RECIPIENT'), async (req, res) => {
  try {
    const claims = await Claim.find({ recipientId: req.user._id })
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    // Attach QR code image data URL for active claims
    const claimsWithQR = await Promise.all(
      claims.map(async (c) => {
        let qrCodeDataUrl = null;
        if (c.qrSecurityToken && c.status !== 'CANCELLED') {
          try {
            qrCodeDataUrl = await QRCode.toDataURL(c.qrSecurityToken, {
              width: 250,
              margin: 1.5,
              color: { dark: '#047857', light: '#FFFFFF' },
            });
          } catch (e) {
            // QR generation fallback
          }
        }
        return {
          ...c,
          qrCodeDataUrl,
        };
      })
    );

    return res.status(200).json({ claims: claimsWithQR });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch claims.' });
  }
});

// GET /api/claims/:id (Detailed claim and checklist inspection)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .populate('donationId')
      .populate('recipientId', 'email phone name')
      .populate('donorId', 'email phone name')
      .lean();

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

    let qrCodeDataUrl = null;
    if (claim.qrSecurityToken) {
      try {
        qrCodeDataUrl = await QRCode.toDataURL(claim.qrSecurityToken, {
          width: 300,
          margin: 2,
          color: { dark: '#047857', light: '#FFFFFF' },
        });
      } catch (e) {
        // Fallback
      }
    }

    return res.status(200).json({
      claim: { ...claim, qrCodeDataUrl },
      checklist,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch claim.' });
  }
});

// PATCH /api/claims/:id/cancel (Cancel active claim and restore donation availability)
router.patch('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found.' });
    }

    const isAuthorized =
      claim.recipientId.equals(req.user._id) ||
      claim.donorId.equals(req.user._id) ||
      req.user.role === 'ADMIN';

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Unauthorized to cancel this claim.' });
    }

    if (claim.status === 'COLLECTED') {
      return res.status(400).json({ message: 'Cannot cancel a collection that has already been confirmed.' });
    }

    claim.status = 'CANCELLED';
    await claim.save();

    // Revert donation to AVAILABLE
    await Donation.findByIdAndUpdate(claim.donationId, {
      status: 'AVAILABLE',
      claimedBy: null,
      claimedAt: null,
    });

    // Notify parties
    await Notification.create({
      userId: claim.donorId,
      title: 'Claim Cancelled',
      message: `The claim on your surplus food donation has been cancelled and returned to available listings.`,
      type: 'CLAIM_CANCELLED',
      relatedEntityId: claim.donationId,
    });

    return res.status(200).json({
      success: true,
      message: 'Claim cancelled successfully and listing restored to available.',
      claim,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to cancel claim: ' + error.message });
  }
});

module.exports = router;
