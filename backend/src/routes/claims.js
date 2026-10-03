const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const QRCode = require('qrcode');
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const Checklist = require('../models/Checklist');
const Notification = require('../models/Notification');
const RecipientProfile = require('../models/RecipientProfile');
const notificationService = require('../services/notificationService');
const realtimeSync = require('../services/realtimeSync');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { withTransaction } = require('../utils/transaction');

// POST /api/claims (Recipient claims food atomically)
router.post('/', requireAuth, requireRole('RECIPIENT'), async (req, res) => {
  try {
    const { donationId, representative, expectedPickupTime, notes } = req.body;

    if (!donationId || !representative || !representative.fullName || !representative.contactNumber) {
      return res.status(400).json({
        success: false,
        message: 'Donation ID and representative details (full name & contact) are required.',
      });
    }

    const now = new Date();

    // Generate unique cryptographically secure QR security token
    const qrSecurityToken = crypto.randomBytes(24).toString('hex');

    // Atomic transaction executing donation claiming, claim creation, and checklist initialization
    const { donation, claim } = await withTransaction(async (session) => {
      const queryOpt = session ? { session } : {};

      // Atomic race-safe status transition preventing double claims
      const updatedDonation = await Donation.findOneAndUpdate(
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
        { new: true, ...queryOpt }
      );

      if (!updatedDonation) {
        const error = new Error('This food listing is no longer available or was already claimed by another organization.');
        error.code = 'FOOD_ALREADY_CLAIMED';
        error.status = 409;
        throw error;
      }

      const scheduledTime = expectedPickupTime ? new Date(expectedPickupTime) : updatedDonation.pickupDateTime;

      const [createdClaim] = await Claim.create(
        [
          {
            donationId: updatedDonation._id,
            recipientId: req.user._id,
            donorId: updatedDonation.donorId,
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
          },
        ],
        queryOpt
      );

      // Initialize Checklist copying donor's handling affirmations for on-site inspection
      const checklistItems = (updatedDonation.donorChecklist || []).map((ch) => ({
        item: ch.item,
        isMandatory: ch.isMandatory !== false,
        verifiedByRepresentative: false,
      }));

      await Checklist.create(
        [
          {
            donationId: updatedDonation._id,
            claimId: createdClaim._id,
            items: checklistItems,
          },
        ],
        queryOpt
      );

      // Clean up "new food available" notifications for this donation from other recipients' dashboards
      await Notification.deleteMany(
        {
          relatedEntityType: 'DONATION',
          relatedEntityId: updatedDonation._id,
          type: { $in: ['SUITABLE_FOOD_AVAILABLE', 'NEW_MATCHING_FOOD'] },
          userId: { $ne: req.user._id },
        },
        queryOpt
      );

      return { donation: updatedDonation, claim: createdClaim };
    });

    // Dispatch real event notifications to donor and claiming recipient
    const recipientProfile = await RecipientProfile.findOne({ userId: req.user._id });
    notificationService.notifyClaimCreated(
      claim,
      donation,
      representative.fullName,
      recipientProfile?.organizationName
    ).catch((err) => {
      console.error('Failed to dispatch claim creation notifications:', err.message);
    });

    // Real-time synchronization broadcast across all connected clients
    realtimeSync.notifyFoodClaimed(donation._id, req.user._id);
    realtimeSync.notifyNotificationUpdate();

    return res.status(201).json({
      success: true,
      message: 'Food claimed successfully. Recipient representative assigned.',
      claim,
    });
  } catch (error) {
    console.error('Error claiming food:', error);
    const isAlreadyClaimed = error.code === 'FOOD_ALREADY_CLAIMED' || error.status === 409;
    return res.status(error.status || 500).json({
      success: false,
      code: error.code || (isAlreadyClaimed ? 'FOOD_ALREADY_CLAIMED' : 'CLAIM_FAILED'),
      message: error.message || 'Claim failed.',
    });
  }
});

const getFrontendUrl = (req) => {
  if (process.env.FRONTEND_URL) return process.env.FRONTEND_URL.replace(/\/+$/, '');
  if (req && req.headers && req.headers.host) {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    return `${proto}://${req.headers.host}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'https://surplink.vercel.app';
};

// GET /api/claims/my (Recipient's claims with QR codes)
router.get('/my', requireAuth, requireRole('RECIPIENT'), async (req, res) => {
  try {
    const claims = await Claim.find({ recipientId: req.user._id })
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .populate('volunteerRequestId')
      .populate('volunteerId', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    // Attach QR code image data URL and verification URL for active claims
    const frontendUrl = getFrontendUrl(req);
    const claimsWithQR = await Promise.all(
      claims.map(async (c) => {
        let qrCodeDataUrl = null;
        const qrVerificationUrl = `${frontendUrl}/qr/verify?token=${encodeURIComponent(c.qrSecurityToken)}`;
        if (c.qrSecurityToken && c.status !== 'CANCELLED') {
          try {
            qrCodeDataUrl = await QRCode.toDataURL(qrVerificationUrl, {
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
          qrVerificationUrl,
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
    const frontendUrl = getFrontendUrl(req);
    const qrVerificationUrl = `${frontendUrl}/qr/verify?token=${encodeURIComponent(claim.qrSecurityToken)}`;
    if (claim.qrSecurityToken && claim.status !== 'CANCELLED') {
      try {
        qrCodeDataUrl = await QRCode.toDataURL(qrVerificationUrl, {
          width: 300,
          margin: 2,
          color: { dark: '#047857', light: '#FFFFFF' },
        });
      } catch (e) {
        // Fallback
      }
    }

    return res.status(200).json({
      claim: { ...claim, qrCodeDataUrl, qrVerificationUrl },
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

    await withTransaction(async (session) => {
      const queryOpt = session ? { session } : {};

      claim.status = 'CANCELLED';
      await claim.save(queryOpt);

      // Revert donation to AVAILABLE
      await Donation.findByIdAndUpdate(
        claim.donationId,
        {
          status: 'AVAILABLE',
          claimedBy: null,
          claimedAt: null,
        },
        queryOpt
      );
    });

    // Notify parties
    const donation = await Donation.findById(claim.donationId);
    if (donation) {
      notificationService.notifyClaimCancelled(claim, donation, req.user.role).catch((err) => {
        console.error('Failed to dispatch claim cancellation notification:', err.message);
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Claim cancelled successfully and listing restored to available.',
      claim,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to cancel claim: ' + error.message });
  }
});

/**
 * PATCH /api/claims/:id/representative
 * Recipient updates representative details and notifies the donor.
 */
router.patch('/:id/representative', requireAuth, requireRole('RECIPIENT'), async (req, res) => {
  try {
    const { fullName, contactNumber, governmentIdType, idLast4 } = req.body;
    if (!fullName || !contactNumber) {
      return res.status(400).json({ message: 'Representative full name and contact number are required.' });
    }

    const claim = await Claim.findOne({ _id: req.params.id, recipientId: req.user._id });
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found or access denied.' });
    }

    if (claim.status === 'COLLECTED' || claim.status === 'CANCELLED') {
      return res.status(400).json({ message: `Cannot update representative for a claim with status ${claim.status}.` });
    }

    claim.representative = {
      fullName: fullName.trim(),
      contactNumber: contactNumber.trim(),
      governmentIdType: (governmentIdType || 'ORG_ID').trim(),
      idLast4: (idLast4 || '').trim(),
    };
    await claim.save();

    const donation = await Donation.findById(claim.donationId);
    if (donation) {
      notificationService.notifyRepresentativeUpdated(claim, donation, claim.representative).catch((err) => {
        console.error('Failed to dispatch representative update notification:', err.message);
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Representative details updated successfully.',
      representative: claim.representative,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update representative: ' + error.message });
  }
});

module.exports = router;
