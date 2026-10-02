const express = require('express');
const router = express.Router();
const multer = require('multer');
const Donation = require('../models/Donation');
const DonorProfile = require('../models/DonorProfile');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { uploadFoodImage } = require('../services/cloudinaryService');

// Multer in-memory storage for handling image uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid image format. Only JPG, PNG, and WEBP are supported.'));
    }
  },
});

// Valid status transitions state machine
const VALID_STATUS_TRANSITIONS = {
  AVAILABLE: ['CLAIMED', 'EXPIRED', 'CANCELLED'],
  CLAIMED: ['PICKUP_PENDING', 'AVAILABLE', 'CANCELLED', 'EXPIRED'],
  PICKUP_PENDING: ['COLLECTED', 'CLAIMED', 'CANCELLED'],
  COLLECTED: ['COMPLETED'],
  COMPLETED: [],
  EXPIRED: [],
  CANCELLED: [],
};

const isValidStatusTransition = (fromStatus, toStatus) => {
  if (fromStatus === toStatus) return true;
  const allowed = VALID_STATUS_TRANSITIONS[fromStatus];
  return Boolean(allowed && allowed.includes(toStatus));
};

// Standard checklist items supplied by the donor
const STANDARD_CHECKLIST_STATEMENTS = [
  'Prepared recently',
  'Properly packed',
  'Stored appropriately',
  'Within use-by period',
  'No unusual smell/appearance',
  'Suitable for collection',
];

/**
 * Helper to parse and validate date/time windows
 */
const validateDonationDates = ({
  preparationDateTime,
  bestBeforeDateTime,
  availableUntilDateTime,
  pickupDate,
  pickupStartTime,
  pickupEndTime,
  pickupStartDateTime,
  pickupEndDateTime,
}) => {
  const now = new Date();

  // 1. Preparation date
  if (!preparationDateTime) return 'Preparation date and time is required.';
  const prepDate = new Date(preparationDateTime);
  if (isNaN(prepDate.getTime())) return 'Invalid preparation date and time.';
  if (prepDate.getTime() > now.getTime() + 15 * 60 * 1000) {
    return 'Preparation date and time cannot be in the future.';
  }

  // 2. Best-before / use-by date
  if (!bestBeforeDateTime) return 'Best-before / use-by date and time is required.';
  const bestBeforeDate = new Date(bestBeforeDateTime);
  if (isNaN(bestBeforeDate.getTime())) return 'Invalid best-before / use-by date and time.';
  if (bestBeforeDate <= now) {
    return 'Food has expired. Best-before / use-by date and time must be in the future.';
  }
  if (bestBeforeDate <= prepDate) {
    return 'Best-before / use-by time must be after the preparation date and time.';
  }

  // 3. Available-until date
  if (!availableUntilDateTime) return 'Available until date and time is required.';
  const availableUntilDate = new Date(availableUntilDateTime);
  if (isNaN(availableUntilDate.getTime())) return 'Invalid available until date and time.';
  if (availableUntilDate <= now) {
    return 'Available until time cannot be in the past.';
  }
  if (availableUntilDate > bestBeforeDate) {
    return 'Available until time cannot exceed the best-before / use-by date and time.';
  }
  if (availableUntilDate <= prepDate) {
    return 'Available until time must be after preparation date and time.';
  }

  // 4. Pickup window
  if (!pickupDate || !pickupStartTime || !pickupEndTime) {
    return 'Pickup date, start time, and end time are required.';
  }

  const cleanDate = pickupDate.toString().includes('T') ? pickupDate.split('T')[0] : pickupDate.toString().trim();
  const cleanStartTime = pickupStartTime.toString().includes('T') ? pickupStartTime.split('T')[1].slice(0, 5) : pickupStartTime.toString().trim();
  const cleanEndTime = pickupEndTime.toString().includes('T') ? pickupEndTime.split('T')[1].slice(0, 5) : pickupEndTime.toString().trim();

  const pickupStart =
    pickupStartDateTime && !isNaN(new Date(pickupStartDateTime).getTime())
      ? new Date(pickupStartDateTime)
      : new Date(`${cleanDate}T${cleanStartTime}:00`);

  const pickupEnd =
    pickupEndDateTime && !isNaN(new Date(pickupEndDateTime).getTime())
      ? new Date(pickupEndDateTime)
      : new Date(`${cleanDate}T${cleanEndTime}:00`);

  if (isNaN(pickupStart.getTime()) || isNaN(pickupEnd.getTime())) {
    return 'Invalid pickup date or time format.';
  }

  if (pickupEnd <= pickupStart) {
    return 'Pickup end time must be after pickup start time.';
  }

  if (pickupEnd <= now) {
    return 'Pickup window cannot be in the past.';
  }

  if (pickupStart > availableUntilDate) {
    return 'Pickup start time cannot be after the food availability window ends.';
  }

  if (pickupEnd > bestBeforeDate) {
    return 'Pickup window cannot extend beyond the best-before / use-by date and time.';
  }

  return {
    prepDate,
    bestBeforeDate,
    availableUntilDate,
    pickupStart,
    pickupEnd,
    cleanDate,
    cleanStartTime,
    cleanEndTime,
  };
};

// ==========================================
// 1. POST /api/donations/upload-image
// Upload food images to Cloudinary with validation
// ==========================================
router.post('/upload-image', requireAuth, requireRole('DONOR'), (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File size exceeds maximum limit of 5MB.' });
      }
      return res.status(400).json({ message: 'File upload error: ' + err.message });
    } else if (err) {
      return res.status(400).json({ message: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file to upload.' });
    }

    try {
      const uploadResult = await uploadFoodImage(req.file);
      return res.status(200).json({
        success: true,
        message: 'Image uploaded successfully.',
        imageUrl: uploadResult.secure_url,
        publicId: uploadResult.public_id,
      });
    } catch (uploadError) {
      console.error('Image upload failed:', uploadError);
      return res.status(502).json({
        message: uploadError.message || 'Failed to upload image to storage service.',
      });
    }
  });
});

// ==========================================
// 2. GET /api/donations/available
// Public / Recipient search and discovery
// ==========================================
router.get('/available', async (req, res) => {
  try {
    const { category, foodType, search, lat, lng, radiusKm } = req.query;
    const now = new Date();

    const query = {
      status: 'AVAILABLE',
      availableUntilDateTime: { $gt: now },
      bestBeforeDateTime: { $gt: now },
    };

    if (category && category !== 'All') {
      query.category = category;
    }

    if (foodType && ['Veg', 'Non-veg'].includes(foodType)) {
      query.foodType = foodType;
    }

    if (search && search.trim()) {
      query.$or = [
        { foodName: { $regex: search.trim(), $options: 'i' } },
        { description: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    if (lat && lng) {
      const radius = parseFloat(radiusKm) || 25; // default 25km radius
      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: radius * 1000,
        },
      };
    }

    const donations = await Donation.find(query)
      .populate('donorId', 'name email phone donorType')
      .sort({ createdAt: -1 });

    return res.status(200).json({ donations });
  } catch (error) {
    console.error('Error fetching available donations:', error);
    return res.status(500).json({ message: 'Failed to fetch donations.' });
  }
});

// ==========================================
// 3. GET /api/donations/my
// Donor only: get all donations posted by current donor
// ==========================================
router.get('/my', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    const donations = await Donation.find({ donorId: req.user._id })
      .populate('claimedBy', 'name email phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({ donations });
  } catch (error) {
    console.error('Error fetching my donations:', error);
    return res.status(500).json({ message: 'Failed to fetch your donations.' });
  }
});

// ==========================================
// 4. GET /api/donations/:id
// Get single donation details
// ==========================================
router.get('/:id', async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate('donorId', 'name email phone donorType')
      .populate('claimedBy', 'name email phone');

    if (!donation) {
      return res.status(404).json({ message: 'Food donation listing not found.' });
    }

    // Attach donor profile details for verification transparency
    const donorProfile = await DonorProfile.findOne({ userId: donation.donorId._id });

    return res.status(200).json({ donation, donorProfile });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch donation details.' });
  }
});

// ==========================================
// 5. POST /api/donations
// Create a new surplus food listing (Donor only)
// ==========================================
router.post('/', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    const donorProfile = await DonorProfile.findOne({ userId: req.user._id });
    const isIndividualDonor =
      req.user.donorType === 'INDIVIDUAL' || donorProfile?.donorCategory === 'INDIVIDUAL';

    // 1. Individual Donor Verification Enforcement
    if (isIndividualDonor) {
      if (req.user.emailVerified !== true) {
        return res.status(403).json({
          message: 'Email verification is required before posting surplus food.',
          code: 'EMAIL_VERIFICATION_REQUIRED',
        });
      }

      const isAadhaarVerified =
        req.user.aadhaarVerified === true || donorProfile?.verificationStatus === 'VERIFIED';

      if (!isAadhaarVerified) {
        return res.status(403).json({
          message: 'Complete identity verification before posting surplus food.',
          code: 'AADHAAR_VERIFICATION_REQUIRED',
          verificationStatus: donorProfile?.verificationStatus || 'NOT_STARTED',
        });
      }
    } else {
      // Certified Donor: ensure email is verified
      if (req.user.emailVerified !== true) {
        return res.status(403).json({
          message: 'Email verification is required before posting surplus food.',
          code: 'EMAIL_VERIFICATION_REQUIRED',
        });
      }
    }

    const {
      foodType,
      foodName,
      category,
      customCategory,
      description,
      quantity,
      unit,
      preparationDateTime,
      bestBeforeDateTime,
      availableUntilDateTime,
      pickupDate,
      pickupStartTime,
      pickupEndTime,
      pickupStartDateTime,
      pickupEndDateTime,
      pickupAddress,
      longitude,
      latitude,
      foodImageUrl,
      foodImagePublicId,
      ingredients,
      allergens,
      specialInstructions,
      donorChecklist,
    } = req.body;

    // 2. Mandatory field validation
    if (!foodName || !foodName.trim()) {
      return res.status(400).json({ message: 'Food item name is required.' });
    }

    if (!foodType || !['Veg', 'Non-veg'].includes(foodType)) {
      return res.status(400).json({ message: 'Food type must be Veg or Non-veg.' });
    }

    const validCategories = [
      'Cooked Meals',
      'Rice',
      'Roti/Bread',
      'Vegetables',
      'Fruits',
      'Snacks',
      'Bakery',
      'Packaged Food',
      'Beverages',
      'Other',
      'Raw Groceries',
      'Bakery Items',
      'Fruits & Vegetables',
      'Dairy',
    ];
    if (!category || !validCategories.includes(category)) {
      return res.status(400).json({ message: 'Please select a valid food category.' });
    }

    if (category === 'Other' && (!customCategory || !customCategory.trim())) {
      return res.status(400).json({ message: 'Please specify the custom category for "Other".' });
    }

    const numQuantity = Number(quantity);
    if (!quantity || isNaN(numQuantity) || numQuantity <= 0) {
      return res.status(400).json({ message: 'Please enter a valid positive quantity greater than 0.' });
    }

    const validUnits = ['kg', 'liters', 'servings', 'boxes', 'packets', 'items', 'meals', 'plates'];
    if (!unit || !validUnits.includes(unit)) {
      return res.status(400).json({ message: 'Please select a valid unit of measurement.' });
    }

    // 3. Date & Time Validations
    const dateValidation = validateDonationDates({
      preparationDateTime,
      bestBeforeDateTime,
      availableUntilDateTime,
      pickupDate,
      pickupStartTime,
      pickupEndTime,
      pickupStartDateTime,
      pickupEndDateTime,
    });

    if (typeof dateValidation === 'string') {
      return res.status(400).json({ message: dateValidation });
    }

    // 4. Pickup Address & Location
    if (!pickupAddress || !pickupAddress.city || !pickupAddress.state) {
      return res.status(400).json({ message: 'Pickup city and state are required.' });
    }

    const lng = parseFloat(longitude);
    const lat = parseFloat(latitude);
    if (isNaN(lng) || isNaN(lat) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ message: 'Valid pickup location coordinates (latitude and longitude) are required.' });
    }

    // 5. Donor Checklist Validation
    let formattedChecklist = [];
    if (Array.isArray(donorChecklist) && donorChecklist.length > 0) {
      formattedChecklist = donorChecklist.map((item) => ({
        item: typeof item === 'string' ? item : item.item,
        confirmed: typeof item === 'object' && item.confirmed !== undefined ? Boolean(item.confirmed) : true,
        isMandatory: typeof item === 'object' && item.isMandatory !== undefined ? Boolean(item.isMandatory) : true,
      }));
    } else {
      formattedChecklist = STANDARD_CHECKLIST_STATEMENTS.map((stmt) => ({
        item: stmt,
        confirmed: true,
        isMandatory: true,
      }));
    }

    const allMandatoryConfirmed = formattedChecklist
      .filter((c) => c.isMandatory)
      .every((c) => c.confirmed);

    if (!allMandatoryConfirmed) {
      return res.status(400).json({
        message: 'All mandatory food condition checklist statements must be reviewed and confirmed.',
      });
    }

    // 6. Create Donation Record
    const newDonation = await Donation.create({
      donorId: req.user._id,
      foodType,
      foodName: foodName.trim(),
      category,
      customCategory: category === 'Other' ? (customCategory || '').trim() : '',
      description: (description || '').trim(),
      quantity: numQuantity,
      unit,
      preparationDateTime: dateValidation.prepDate,
      bestBeforeDateTime: dateValidation.bestBeforeDate,
      availableUntilDateTime: dateValidation.availableUntilDate,
      pickupDate: dateValidation.cleanDate,
      pickupStartTime: dateValidation.cleanStartTime,
      pickupEndTime: dateValidation.cleanEndTime,
      pickupDateTime: dateValidation.pickupStart,
      pickupAddress: {
        street: (pickupAddress.street || '').trim(),
        city: (pickupAddress.city || '').trim(),
        state: (pickupAddress.state || '').trim(),
        postalCode: (pickupAddress.postalCode || '').trim(),
      },
      location: {
        type: 'Point',
        coordinates: [lng, lat],
      },
      foodImageUrl: foodImageUrl || null,
      foodImagePublicId: foodImagePublicId || null,
      ingredients: Array.isArray(ingredients) ? ingredients.map((i) => i.trim()).filter(Boolean) : [],
      allergens: Array.isArray(allergens) ? allergens.map((a) => a.trim()).filter(Boolean) : [],
      specialInstructions: (specialInstructions || '').trim(),
      donorChecklist: formattedChecklist,
      status: 'AVAILABLE',
    });

    return res.status(201).json({
      success: true,
      message: 'Surplus food listing published successfully.',
      donation: newDonation,
    });
  } catch (error) {
    console.error('Error creating donation:', error);
    return res.status(500).json({ message: 'Failed to create donation listing: ' + error.message });
  }
});

// ==========================================
// 6. PUT /api/donations/:id
// Update surplus food listing (Donor only - IDOR protected)
// ==========================================
router.put('/:id', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);

    if (!donation) {
      return res.status(404).json({ message: 'Food donation listing not found.' });
    }

    // IDOR Protection: only the owner can modify their donation
    if (donation.donorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized. You can only modify your own listings.' });
    }

    // State check: cannot edit details once claimed or collected
    if (donation.status !== 'AVAILABLE') {
      return res.status(400).json({
        message: `Listing cannot be modified in '${donation.status}' state. Only AVAILABLE listings can be edited.`,
      });
    }

    const {
      foodType,
      foodName,
      category,
      customCategory,
      description,
      quantity,
      unit,
      preparationDateTime,
      bestBeforeDateTime,
      availableUntilDateTime,
      pickupDate,
      pickupStartTime,
      pickupEndTime,
      pickupStartDateTime,
      pickupEndDateTime,
      pickupAddress,
      longitude,
      latitude,
      foodImageUrl,
      foodImagePublicId,
      ingredients,
      allergens,
      specialInstructions,
      donorChecklist,
      status,
    } = req.body;

    // Enforce status transition if status change requested
    if (status && status !== donation.status) {
      if (!isValidStatusTransition(donation.status, status)) {
        return res.status(400).json({
          message: `Invalid status transition from ${donation.status} to ${status}.`,
        });
      }
      donation.status = status;
    }

    // Validate fields if updating food details
    if (foodName !== undefined) {
      if (!foodName || !foodName.trim()) {
        return res.status(400).json({ message: 'Food item name cannot be empty.' });
      }
      donation.foodName = foodName.trim();
    }

    if (foodType !== undefined) {
      if (!['Veg', 'Non-veg'].includes(foodType)) {
        return res.status(400).json({ message: 'Food type must be Veg or Non-veg.' });
      }
      donation.foodType = foodType;
    }

    if (category !== undefined) {
      donation.category = category;
      if (category === 'Other' && customCategory) {
        donation.customCategory = customCategory.trim();
      }
    }

    if (quantity !== undefined) {
      const numQuantity = Number(quantity);
      if (isNaN(numQuantity) || numQuantity <= 0) {
        return res.status(400).json({ message: 'Quantity must be a positive number greater than 0.' });
      }
      donation.quantity = numQuantity;
    }

    if (unit !== undefined) {
      donation.unit = unit;
    }

    if (description !== undefined) {
      donation.description = description.trim();
    }

    if (specialInstructions !== undefined) {
      donation.specialInstructions = specialInstructions.trim();
    }

    if (foodImageUrl !== undefined) {
      donation.foodImageUrl = foodImageUrl;
    }

    if (foodImagePublicId !== undefined) {
      donation.foodImagePublicId = foodImagePublicId;
    }

    // Validate dates if any date/time field is provided
    const newPrep = preparationDateTime || donation.preparationDateTime;
    const newBestBefore = bestBeforeDateTime || donation.bestBeforeDateTime;
    const newAvailable = availableUntilDateTime || donation.availableUntilDateTime;
    const newPickupDate = pickupDate || donation.pickupDate;
    const newPickupStart = pickupStartTime || donation.pickupStartTime;
    const newPickupEnd = pickupEndTime || donation.pickupEndTime;

    const dateValidation = validateDonationDates({
      preparationDateTime: newPrep,
      bestBeforeDateTime: newBestBefore,
      availableUntilDateTime: newAvailable,
      pickupDate: newPickupDate,
      pickupStartTime: newPickupStart,
      pickupEndTime: newPickupEnd,
      pickupStartDateTime,
      pickupEndDateTime,
    });

    if (typeof dateValidation === 'string') {
      return res.status(400).json({ message: dateValidation });
    }

    donation.preparationDateTime = dateValidation.prepDate;
    donation.bestBeforeDateTime = dateValidation.bestBeforeDate;
    donation.availableUntilDateTime = dateValidation.availableUntilDate;
    donation.pickupDate = dateValidation.cleanDate;
    donation.pickupStartTime = dateValidation.cleanStartTime;
    donation.pickupEndTime = dateValidation.cleanEndTime;
    donation.pickupDateTime = dateValidation.pickupStart;

    if (pickupAddress) {
      donation.pickupAddress = {
        street: (pickupAddress.street || donation.pickupAddress?.street || '').trim(),
        city: (pickupAddress.city || donation.pickupAddress?.city || '').trim(),
        state: (pickupAddress.state || donation.pickupAddress?.state || '').trim(),
        postalCode: (pickupAddress.postalCode || donation.pickupAddress?.postalCode || '').trim(),
      };
    }

    if (longitude !== undefined && latitude !== undefined) {
      const lng = parseFloat(longitude);
      const lat = parseFloat(latitude);
      if (!isNaN(lng) && !isNaN(lat) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        donation.location = {
          type: 'Point',
          coordinates: [lng, lat],
        };
      }
    }

    if (Array.isArray(donorChecklist) && donorChecklist.length > 0) {
      donation.donorChecklist = donorChecklist.map((item) => ({
        item: typeof item === 'string' ? item : item.item,
        confirmed: typeof item === 'object' && item.confirmed !== undefined ? Boolean(item.confirmed) : true,
        isMandatory: typeof item === 'object' && item.isMandatory !== undefined ? Boolean(item.isMandatory) : true,
      }));
    }

    if (Array.isArray(ingredients)) {
      donation.ingredients = ingredients.map((i) => i.trim()).filter(Boolean);
    }

    if (Array.isArray(allergens)) {
      donation.allergens = allergens.map((a) => a.trim()).filter(Boolean);
    }

    await donation.save();

    return res.status(200).json({
      success: true,
      message: 'Surplus food listing updated successfully.',
      donation,
    });
  } catch (error) {
    console.error('Error updating donation:', error);
    return res.status(500).json({ message: 'Failed to update donation: ' + error.message });
  }
});

// ==========================================
// 7. DELETE /api/donations/:id
// Cancel or remove surplus food listing (Donor only - IDOR protected)
// ==========================================
router.delete('/:id', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);

    if (!donation) {
      return res.status(404).json({ message: 'Food donation listing not found.' });
    }

    // IDOR Protection: only the owner can delete or cancel their donation
    if (donation.donorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized. You can only delete your own listings.' });
    }

    // Cannot delete or cancel if collected or completed
    if (['COLLECTED', 'COMPLETED'].includes(donation.status)) {
      return res.status(400).json({
        message: 'Cannot delete or cancel a donation that has already been collected or completed.',
      });
    }

    if (donation.status === 'CLAIMED') {
      // If claimed, transition to CANCELLED and notify the recipient organization
      donation.status = 'CANCELLED';
      await donation.save();

      if (donation.claimedBy) {
        try {
          await Notification.create({
            recipientId: donation.claimedBy,
            title: 'Food Donation Cancelled',
            message: `The surplus food listing "${donation.foodName}" was cancelled by the donor.`,
            type: 'DONATION_CANCELLED',
            relatedId: donation._id,
          });
        } catch (notifErr) {
          console.error('Failed to dispatch cancellation notification:', notifErr.message);
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Claimed food listing has been cancelled and recipient notified.',
        donation,
      });
    }

    // If AVAILABLE or EXPIRED or CANCELLED, delete the document
    await Donation.findByIdAndDelete(donation._id);

    return res.status(200).json({
      success: true,
      message: 'Surplus food listing removed successfully.',
    });
  } catch (error) {
    console.error('Error deleting donation:', error);
    return res.status(500).json({ message: 'Failed to delete donation: ' + error.message });
  }
});

// ==========================================
// 8. PATCH /api/donations/:id/cancel
// Explicit cancel endpoint (backward compatibility)
// ==========================================
router.patch('/:id/cancel', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    const donation = await Donation.findOne({ _id: req.params.id, donorId: req.user._id });
    if (!donation) {
      return res.status(404).json({ message: 'Donation not found or unauthorized.' });
    }

    if (['COLLECTED', 'COMPLETED'].includes(donation.status)) {
      return res.status(400).json({ message: 'Cannot cancel a completed or collected donation.' });
    }

    if (!isValidStatusTransition(donation.status, 'CANCELLED')) {
      return res.status(400).json({ message: `Cannot transition from ${donation.status} to CANCELLED.` });
    }

    donation.status = 'CANCELLED';
    await donation.save();

    return res.status(200).json({ success: true, message: 'Donation listing cancelled.', donation });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to cancel donation.' });
  }
});

module.exports = router;
