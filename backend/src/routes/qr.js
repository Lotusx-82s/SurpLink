const express = require('express');
const router = express.Router();
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const Checklist = require('../models/Checklist');
const CollectionRecord = require('../models/CollectionRecord');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const VolunteerProfile = require('../models/VolunteerProfile');
const VolunteerRequest = require('../models/VolunteerRequest');
const AuditLog = require('../models/AuditLog');
const notificationService = require('../services/notificationService');
const { requireAuth } = require('../middleware/auth');
const { withTransaction } = require('../utils/transaction');

/**
 * Helper to normalize and extract QR security token from either a raw string
 * or a scanned URL (e.g. "https://foodlink.org/qr/verify?token=XYZ" or "/qr/verify/XYZ")
 */
function extractToken(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return '';
  const trimmed = rawInput.trim();

  // If input is a URL containing ?token= or &token=
  try {
    if (trimmed.includes('token=')) {
      const match = trimmed.match(/[?&]token=([^&]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]).trim();
      }
    }
    // If input is a URL path ending with /qr/verify/:token
    if (trimmed.includes('/qr/verify/')) {
      const parts = trimmed.split('/qr/verify/');
      if (parts[1]) {
        const tokenCandidate = parts[1].split(/[?#]/)[0];
        if (tokenCandidate) return decodeURIComponent(tokenCandidate).trim();
      }
    }
  } catch (e) {
    // Fall back to trimmed string
  }
  return trimmed;
}

// ==========================================
// 1. POST /api/qr/verify
// Validate QR, authorize scanner, and return complete real food information
// CRITICAL RULE: DO NOT CONSUME QR HERE. QR REMAINS ACTIVE.
// ==========================================
router.post('/verify', requireAuth, async (req, res) => {
  try {
    const rawInput = req.body.token || req.body.qrSecurityToken || '';
    const token = extractToken(rawInput);

    if (!token) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'QR security token is required.',
      });
    }

    // 1. Check if a CollectionRecord already exists for this token (Already Used)
    const existingCollection = await CollectionRecord.findOne({
      $or: [{ qrSecurityToken: token }, { verificationReference: token }],
    })
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .populate('recipientId', 'name email phone')
      .lean();

    if (existingCollection) {
      return res.status(400).json({
        success: false,
        code: 'QR_ALREADY_USED',
        status: 'USED',
        message: 'This QR code has already been used to confirm this food collection and is no longer valid.',
        collection: {
          foodName: existingCollection.donationId?.foodName || 'Surplus Food',
          quantity: existingCollection.quantityCollected,
          unit: existingCollection.unit,
          collectedAt: existingCollection.collectedAt,
          verificationReference: existingCollection.verificationReference,
          donorName: existingCollection.donorId?.name || 'Donor',
          recipientName: existingCollection.recipientId?.name || 'Recipient',
          collectionMode: existingCollection.collectionMode || 'RECIPIENT_REPRESENTATIVE',
        },
      });
    }

    // 2. Find Claim associated with this QR token
    const claim = await Claim.findOne({ qrSecurityToken: token })
      .populate('donationId')
      .populate('donorId', 'name email phone role donorType')
      .populate('recipientId', 'name email phone role recipientType')
      .populate('volunteerId', 'name email phone role');

    if (!claim) {
      return res.status(404).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR Code. No matching food donation claim found.',
      });
    }

    // 3. Verify Claim has associated Donation
    const donation = claim.donationId;
    if (!donation) {
      return res.status(404).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Associated surplus food listing not found.',
      });
    }

    // 4. Check if already USED or COLLECTED
    if (claim.qrStatus === 'USED' || claim.status === 'COLLECTED') {
      return res.status(400).json({
        success: false,
        code: 'QR_ALREADY_USED',
        status: 'USED',
        message: 'This QR code has already been used to confirm this food collection and is no longer valid.',
      });
    }

    // 5. Check if CANCELLED
    if (claim.qrStatus === 'CANCELLED' || claim.status === 'CANCELLED' || donation.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        code: 'QR_CANCELLED',
        status: 'CANCELLED',
        message: 'QR Code Cancelled. This claim or surplus food listing has been cancelled.',
      });
    }

    // 6. Check if EXPIRED
    const now = new Date();
    const isExpired =
      claim.qrStatus === 'EXPIRED' ||
      claim.status === 'EXPIRED' ||
      donation.status === 'EXPIRED' ||
      (donation.availableUntilDateTime && now > new Date(donation.availableUntilDateTime));

    if (isExpired) {
      if (claim.qrStatus !== 'EXPIRED') {
        claim.qrStatus = 'EXPIRED';
        claim.status = 'EXPIRED';
        await claim.save();
      }
      return res.status(400).json({
        success: false,
        code: 'QR_EXPIRED',
        status: 'EXPIRED',
        message: 'QR Code Expired. The collection window for this surplus food has passed.',
      });
    }

    // 7. Authorization Check:
    // Authorized roles:
    // - If collectionMode === 'FOODLINK_VOLUNTEER': Assigned volunteer, or donor, or admin.
    // - If collectionMode === 'RECIPIENT_REPRESENTATIVE': Recipient organization, or donor, or admin.
    const isDonor = claim.donorId?._id && claim.donorId._id.equals(req.user._id);
    const isRecipient = claim.recipientId?._id && claim.recipientId._id.equals(req.user._id);
    const isAssignedVolunteer = claim.volunteerId?._id && claim.volunteerId._id.equals(req.user._id);
    const isAdmin = req.user.role === 'ADMIN';

    if (claim.collectionMode === 'FOODLINK_VOLUNTEER') {
      if (!isAssignedVolunteer && !isDonor && !isAdmin) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED',
          message: 'You are not authorized to confirm this collection. This collection is assigned to another FoodLink volunteer.',
        });
      }
    } else {
      if (!isRecipient && !isDonor && !isAdmin) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED',
          message: 'You are not authorized to confirm this collection. Only the claimed recipient organization or donor can verify this handover.',
        });
      }
    }

    // 8. Fetch real supporting database information
    const [donorProfile, recipientProfile, checklist, volunteerProfile] = await Promise.all([
      DonorProfile.findOne({ userId: claim.donorId._id }).lean(),
      RecipientProfile.findOne({ userId: claim.recipientId._id }).lean(),
      Checklist.findOne({ claimId: claim._id }).lean(),
      claim.volunteerId?._id ? VolunteerProfile.findOne({ userId: claim.volunteerId._id }).lean() : Promise.resolve(null),
    ]);

    // Format checklist items from DB
    const checklistItems =
      checklist?.items && checklist.items.length > 0
        ? checklist.items
        : (donation.donorChecklist || []).map((c) => ({
            item: c.item,
            isMandatory: c.isMandatory !== false,
            verifiedByRepresentative: false,
          }));

    // Return complete real database data without modifying any state
    return res.status(200).json({
      success: true,
      qrStatus: claim.qrStatus || 'ACTIVE',
      food: {
        id: donation._id,
        foodName: donation.foodName,
        category: donation.category,
        customCategory: donation.customCategory || '',
        foodType: donation.foodType,
        description: donation.description || 'Not provided by donor',
        quantity: donation.quantity,
        unit: donation.unit,
        foodImageUrl: donation.foodImageUrl || null,
        preparationDateTime: donation.preparationDateTime,
        bestBeforeDateTime: donation.bestBeforeDateTime,
        availableUntilDateTime: donation.availableUntilDateTime,
        pickupDate: donation.pickupDate,
        pickupStartTime: donation.pickupStartTime,
        pickupEndTime: donation.pickupEndTime,
        pickupDateTime: donation.pickupDateTime,
        ingredients: donation.ingredients && donation.ingredients.length > 0 ? donation.ingredients : [],
        allergens: donation.allergens && donation.allergens.length > 0 ? donation.allergens : [],
        specialInstructions: donation.specialInstructions || 'Not provided by donor',
      },
      donor: {
        id: claim.donorId._id,
        name: claim.donorId.name,
        donorType: donorProfile?.donorCategory || claim.donorId.donorType || 'CERTIFIED_ORGANIZATION',
        organizationName: donorProfile?.organizationName || 'Not provided by donor',
        organizationType: donorProfile?.organizationType || 'Not provided by donor',
        contactPhone: donorProfile?.phone || claim.donorId.phone || 'Not provided by donor',
        city: donorProfile?.address?.city || donation.pickupAddress?.city || '',
        state: donorProfile?.address?.state || donation.pickupAddress?.state || '',
        verificationStatus: donorProfile?.verificationStatus || 'NOT_REQUIRED',
      },
      recipient: {
        id: claim.recipientId._id,
        organizationName: recipientProfile?.organizationName || claim.recipientId.name,
        recipientType: recipientProfile?.recipientType || 'NGO',
        representativeName: claim.representative?.fullName || 'Not provided',
        representativeContact: claim.representative?.contactNumber || 'Not provided',
        vehicleNumber: claim.representative?.vehicleNumber || 'Not provided',
      },
      pickup: {
        street: donation.pickupAddress?.street || 'Not provided by donor',
        city: donation.pickupAddress?.city || '',
        state: donation.pickupAddress?.state || '',
        postalCode: donation.pickupAddress?.postalCode || '',
        collectionMode: claim.collectionMode || 'RECIPIENT_REPRESENTATIVE',
        volunteer: claim.volunteerId
          ? {
              id: claim.volunteerId._id,
              name: claim.volunteerId.name,
              phone: claim.volunteerId.phone || '',
              transportationCapability: volunteerProfile?.transportationCapability || 'Not specified',
            }
          : null,
        donationReference: donation._id.toString(),
        claimReference: claim._id.toString(),
        currentDonationStatus: donation.status,
        currentClaimStatus: claim.status,
      },
      checklist: checklistItems,
      token,
    });
  } catch (error) {
    console.error('Error verifying QR code:', error);
    return res.status(500).json({
      success: false,
      code: 'SERVER_ERROR',
      message: 'Unable to verify QR code. Please try again.',
    });
  }
});

// ==========================================
// 2. POST /api/qr/confirm
// Atomically confirms collection and permanently transitions QR: ACTIVE -> USED
// ==========================================
router.post('/confirm', requireAuth, async (req, res) => {
  try {
    const rawInput = req.body.token || req.body.qrSecurityToken || '';
    const token = extractToken(rawInput);
    const { beneficiariesServedEstimate, notes, checklistAcknowledged } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'QR security token is required.',
      });
    }

    const now = new Date();

    // Find the claim first to check authorization before entering transaction
    const preliminaryClaim = await Claim.findOne({ qrSecurityToken: token })
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .populate('recipientId', 'name email phone')
      .populate('volunteerId', 'name email phone');

    if (!preliminaryClaim) {
      // Check if already used
      const existing = await CollectionRecord.findOne({
        $or: [{ qrSecurityToken: token }, { verificationReference: token }],
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          code: 'QR_ALREADY_USED',
          message: 'This QR code has already been used to confirm this food collection and is no longer valid.',
        });
      }
      return res.status(404).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR Code. No matching food donation claim found.',
      });
    }

    // Enforce authorization
    const isDonor = preliminaryClaim.donorId?._id && preliminaryClaim.donorId._id.equals(req.user._id);
    const isRecipient = preliminaryClaim.recipientId?._id && preliminaryClaim.recipientId._id.equals(req.user._id);
    const isAssignedVolunteer = preliminaryClaim.volunteerId?._id && preliminaryClaim.volunteerId._id.equals(req.user._id);
    const isAdmin = req.user.role === 'ADMIN';

    if (preliminaryClaim.collectionMode === 'FOODLINK_VOLUNTEER') {
      if (!isAssignedVolunteer && !isDonor && !isAdmin) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED',
          message: 'You are not authorized to confirm this collection. This collection is assigned to another FoodLink volunteer.',
        });
      }
    } else {
      if (!isRecipient && !isDonor && !isAdmin) {
        return res.status(403).json({
          success: false,
          code: 'UNAUTHORIZED',
          message: 'You are not authorized to confirm this collection. Only the claimed recipient organization or donor can verify this handover.',
        });
      }
    }

    // Execute atomic transaction for state changes
    const transactionResult = await withTransaction(async (session) => {
      const queryOpt = session ? { session } : {};

      // 1. Revalidate Claim state inside transaction
      const claim = await Claim.findOne({ qrSecurityToken: token }, null, queryOpt)
        .populate('donationId')
        .populate('donorId', 'name email phone')
        .populate('recipientId', 'name email phone');

      if (!claim) {
        const err = new Error('Invalid QR code.');
        err.code = 'INVALID_QR';
        err.status = 404;
        throw err;
      }

      // Check if already used or collected
      if (claim.qrStatus === 'USED' || claim.status === 'COLLECTED') {
        const err = new Error('This QR code has already been used to confirm this food collection and is no longer valid.');
        err.code = 'QR_ALREADY_USED';
        err.status = 400;
        throw err;
      }

      // Double-check CollectionRecord inside transaction
      const existingRecord = await CollectionRecord.findOne(
        {
          $or: [{ claimId: claim._id }, { qrSecurityToken: token }, { verificationReference: token }],
        },
        null,
        queryOpt
      );

      if (existingRecord) {
        const err = new Error('This QR code has already been used to confirm this food collection and is no longer valid.');
        err.code = 'QR_ALREADY_USED';
        err.status = 400;
        throw err;
      }

      if (['CANCELLED', 'EXPIRED'].includes(claim.status) || ['CANCELLED', 'EXPIRED'].includes(claim.qrStatus)) {
        const err = new Error(`Cannot confirm collection for claim with status ${claim.status}.`);
        err.code = `QR_${claim.status}`;
        err.status = 400;
        throw err;
      }

      const donation = claim.donationId;
      if (!donation) {
        const err = new Error('Associated donation not found.');
        err.code = 'INVALID_DONATION';
        err.status = 404;
        throw err;
      }

      // 2. Atomically transition QR Status: ACTIVE -> USED
      claim.qrStatus = 'USED';
      claim.qrUsedAt = now;
      claim.qrUsedBy = req.user._id;
      claim.qrVerificationReference = token;
      claim.status = 'COLLECTED';
      await claim.save(queryOpt);

      // 3. Create CollectionRecord
      const [collectionRecord] = await CollectionRecord.create(
        [
          {
            donationId: donation._id,
            claimId: claim._id,
            donorId: claim.donorId?._id || claim.donorId,
            recipientId: claim.recipientId?._id || claim.recipientId,
            collectionMode: claim.collectionMode || 'RECIPIENT_REPRESENTATIVE',
            volunteerId: claim.volunteerId?._id || claim.volunteerId || null,
            volunteerRequestId: claim.volunteerRequestId || null,
            verificationReference: token,
            qrSecurityToken: token,
            collectedAt: now,
            representative: {
              representativeName: claim.representative?.fullName || req.user.name,
              representativeContact: claim.representative?.contactNumber || req.user.phone || '',
              vehicleNumber: claim.representative?.vehicleNumber || '',
            },
            checklistAcknowledgement: {
              verified: checklistAcknowledged !== false,
              verifiedAt: now,
              verifiedBy: req.user.name,
              notes: notes?.trim() || '',
            },
            quantityCollected: donation.quantity,
            unit: donation.unit,
            beneficiariesServedEstimate: parseInt(beneficiariesServedEstimate, 10) || donation.quantity,
          },
        ],
        queryOpt
      );

      // 4. Update Donation status to COLLECTED
      await Donation.findByIdAndUpdate(donation._id, { status: 'COLLECTED' }, queryOpt);

      // 5. If volunteer mode, update VolunteerRequest and VolunteerProfile
      if (claim.volunteerRequestId) {
        await VolunteerRequest.findByIdAndUpdate(
          claim.volunteerRequestId,
          { status: 'COLLECTED', completedAt: now },
          queryOpt
        );
      }
      const volunteerUserId = claim.volunteerId?._id || claim.volunteerId;
      if (volunteerUserId) {
        await VolunteerProfile.findOneAndUpdate(
          { userId: volunteerUserId },
          {
            $inc: { completedAssignments: 1 },
            $set: { status: 'AVAILABLE', activeAssignmentId: null },
          },
          queryOpt
        );
      }

      return {
        claim,
        donation,
        collectionRecord,
      };
    });

    const { claim, donation, collectionRecord } = transactionResult;

    // Record immutable audit log
    await AuditLog.create({
      userId: req.user._id,
      action: 'QR_COLLECTION_CONFIRMED',
      details: {
        qrVerificationReference: token.substring(0, 10) + '...',
        donationId: donation._id,
        foodName: donation.foodName,
        quantity: donation.quantity,
        unit: donation.unit,
        claimId: claim._id,
        collectionRecordId: collectionRecord._id,
        collectionMode: claim.collectionMode,
        confirmedByUserId: req.user._id,
        confirmedByRole: req.user.role,
        timestamp: now,
      },
    }).catch((err) => console.warn('AuditLog error:', err.message));

    // Dispatch real event notifications
    notificationService.notifyCollectionConfirmed(
      claim,
      donation,
      collectionRecord,
      claim.representative?.fullName || req.user.name
    ).catch((err) => {
      console.error('Failed to dispatch collection confirmed notifications:', err.message);
    });

    const volunteerUserId = claim.volunteerId?._id || claim.volunteerId;
    if (volunteerUserId) {
      notificationService.notifyVolunteerCollectionCompleted(
        volunteerUserId,
        donation,
        collectionRecord
      ).catch((err) => {
        console.error('Failed to dispatch volunteer collection notification:', err.message);
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Food collection has been successfully confirmed. This QR code can no longer be used.',
      qrStatus: 'USED',
      collection: {
        foodName: donation.foodName,
        quantity: donation.quantity,
        unit: donation.unit,
        donorName: claim.donorId?.name || 'Donor',
        recipientName: claim.recipientId?.name || 'Recipient Organization',
        collectionMode: claim.collectionMode || 'RECIPIENT_REPRESENTATIVE',
        confirmedAt: now,
        verificationReference: token,
        collectionRecordId: collectionRecord._id,
      },
    });
  } catch (error) {
    console.error('Error confirming QR collection:', error);
    if (error.code === 'QR_ALREADY_USED') {
      return res.status(400).json({
        success: false,
        code: 'QR_ALREADY_USED',
        message: 'This QR code has already been used to confirm this food collection and is no longer valid.',
      });
    }
    return res.status(error.status || 500).json({
      success: false,
      code: error.code || 'SERVER_ERROR',
      message: error.message || 'Unable to confirm collection. Please try again.',
    });
  }
});

// ==========================================
// 3. GET /api/qr/status/:token
// Return current QR Status: ACTIVE, USED, EXPIRED, CANCELLED
// ==========================================
router.get('/status/:token', requireAuth, async (req, res) => {
  try {
    const token = extractToken(req.params.token);
    if (!token) {
      return res.status(400).json({ success: false, message: 'Token is required.' });
    }

    const claim = await Claim.findOne({ qrSecurityToken: token });
    if (!claim) {
      const collection = await CollectionRecord.findOne({
        $or: [{ qrSecurityToken: token }, { verificationReference: token }],
      });
      if (collection) {
        return res.status(200).json({ success: true, qrStatus: 'USED' });
      }
      return res.status(404).json({ success: false, message: 'QR not found.' });
    }

    return res.status(200).json({
      success: true,
      qrStatus: claim.qrStatus || (claim.status === 'COLLECTED' ? 'USED' : 'ACTIVE'),
      status: claim.status,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch QR status.' });
  }
});

// Alias for ID status: GET /api/qr/:id/status
router.get('/:id/status', requireAuth, async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({ success: false, message: 'Claim not found.' });
    }
    return res.status(200).json({
      success: true,
      qrStatus: claim.qrStatus || (claim.status === 'COLLECTED' ? 'USED' : 'ACTIVE'),
      status: claim.status,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch QR status.' });
  }
});

module.exports = router;
