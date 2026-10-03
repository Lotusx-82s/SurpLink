const express = require('express');
const router = express.Router();
const multer = require('multer');
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const User = require('../models/User');
const Notification = require('../models/Notification');
const notificationService = require('../services/notificationService');
const realtimeSync = require('../services/realtimeSync');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { uploadFoodImage, deleteFoodImage, isValidFoodImageUrl } = require('../services/cloudinaryService');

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
      const isClientError =
        uploadError.message &&
        (uploadError.message.includes('Invalid') ||
          uploadError.message.includes('exceeds') ||
          uploadError.message.includes('provided'));
      return res.status(isClientError ? 400 : 502).json({
        message: uploadError.message || 'Failed to upload image to storage service.',
      });
    }
  });
});

// Haversine distance calculator in kilometers
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const nLat1 = parseFloat(lat1);
  const nLon1 = parseFloat(lon1);
  const nLat2 = parseFloat(lat2);
  const nLon2 = parseFloat(lon2);
  if (isNaN(nLat1) || isNaN(nLon1) || isNaN(nLat2) || isNaN(nLon2)) return null;
  if (nLat1 === 0 && nLon1 === 0) return null;
  if (nLat2 === 0 && nLon2 === 0) return null;

  const R = 6371; // Earth's radius in km
  const dLat = (nLat2 - nLat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(nLat1 * (Math.PI / 180)) *
      Math.cos(nLat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// Matching evaluation helper
function evaluatePotentialMatch(donation, distanceKm, recipient) {
  if (!recipient || !recipient.recipientType) {
    return {
      isPotentialMatch: false,
      matchScore: 0,
      matchReasons: [],
    };
  }

  const reasons = [];
  let score = 50;

  const {
    recipientType,
    dietaryRestrictions,
    mealTimings,
    receivingTime,
    beneficiaryCount,
    studentCount,
    residentCount,
    childrenCount,
    capacityOccupancy,
    foodRequirements,
  } = recipient;

  // 1. Dietary requirement check
  const hasVegDietaryNeed =
    (dietaryRestrictions && /veg|vegetarian/i.test(dietaryRestrictions)) ||
    ['Old Age Home', 'School', 'Government School'].includes(recipientType);

  if (hasVegDietaryNeed) {
    if (donation.foodType === 'Veg') {
      reasons.push('Vegetarian food aligns with care and dietary preferences');
      score += 15;
    } else if (dietaryRestrictions && /strictly veg|only veg|no non-veg|pure veg/i.test(dietaryRestrictions)) {
      score -= 30;
    }
  }

  // 2. Quantity suitability based on recipient type counts
  const targetCount = parseInt(
    studentCount || childrenCount || residentCount || beneficiaryCount || capacityOccupancy || 0,
    10
  );

  if (targetCount > 0 && donation.quantity) {
    const qty = donation.quantity;
    if (['servings', 'plates', 'meals', 'boxes', 'packets', 'items'].includes(donation.unit)) {
      if (qty >= targetCount * 0.25) {
        reasons.push(`Quantity of ${qty} ${donation.unit} provides meaningful portions for ~${targetCount} individuals`);
        score += 15;
      }
    } else if (donation.unit === 'kg' && qty >= 5) {
      reasons.push(`Bulk quantity of ${qty} kg can support kitchen meal preparation`);
      score += 10;
    }
  }

  // 3. Category match based on recipient type
  if (['School', 'Government School', 'Orphanage'].includes(recipientType)) {
    if (['Cooked Meals', 'Rice', 'Roti/Bread', 'Fruits', 'Snacks', 'Bakery'].includes(donation.category)) {
      reasons.push(`${donation.category} is well-suited for child/student meal distribution`);
      score += 10;
    }
  } else if (recipientType === 'Old Age Home') {
    if (['Cooked Meals', 'Rice', 'Vegetables', 'Fruits'].includes(donation.category)) {
      reasons.push(`Nutritious ${donation.category.toLowerCase()} suitable for senior residents`);
      score += 10;
    }
  } else if (['Government Hospital', 'Private Hospital'].includes(recipientType)) {
    if (donation.donorProfile?.donorCategory === 'CERTIFIED_ORGANIZATION') {
      reasons.push('Certified commercial food establishment donor meets institutional criteria');
      score += 15;
    }
  } else if (['NGO', 'Shelter Home', 'Food Relief Organization'].includes(recipientType)) {
    reasons.push(`Surplus ${donation.category.toLowerCase()} can be integrated into relief distribution`);
    score += 10;
  }

  // 4. Food Requirements keyword alignment
  if (foodRequirements && donation.category) {
    const reqLower = foodRequirements.toLowerCase();
    if (reqLower.includes(donation.category.toLowerCase()) || reqLower.includes(donation.foodName.toLowerCase())) {
      reasons.push(`Matches specified food requirement: "${donation.category}"`);
      score += 15;
    }
  }

  // 5. Proximity
  if (distanceKm !== null) {
    if (distanceKm <= 5) {
      reasons.push(`Nearby pickup: ${distanceKm} km away`);
      score += 15;
    } else if (distanceKm <= 15) {
      reasons.push(`Within local collection distance (${distanceKm} km)`);
      score += 10;
    }
  }

  const isPotentialMatch = score >= 60 || reasons.length >= 2;

  return {
    isPotentialMatch,
    matchScore: Math.min(100, Math.max(0, score)),
    matchReasons: reasons,
  };
}

// ==========================================
// 2. GET /api/donations/available
// Public / Recipient search and discovery
// Strictly real MongoDB records (status === AVAILABLE and valid/not expired)
// Excludes expired, cancelled, completed, claimed records
// ==========================================
router.get('/available', optionalAuth, async (req, res) => {
  try {
    const {
      category,
      foodType,
      search,
      lat,
      lng,
      radiusKm,
      minQuantity,
      maxQuantity,
      pickupDate,
      onlyMatched,
      recipientType,
      dietary,
      targetCount,
    } = req.query;

    const now = new Date();

    // Strict availability and validity filter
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

    if (pickupDate && pickupDate.trim()) {
      query.pickupDate = pickupDate.trim();
    }

    if (minQuantity || maxQuantity) {
      query.quantity = {};
      if (minQuantity) query.quantity.$gte = parseFloat(minQuantity);
      if (maxQuantity) query.quantity.$lte = parseFloat(maxQuantity);
    }

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { foodName: { $regex: term, $options: 'i' } },
        { description: { $regex: term, $options: 'i' } },
        { 'pickupAddress.city': { $regex: term, $options: 'i' } },
      ];
    }

    // Leverage 2dsphere index with $geoWithin when radiusKm, lat, and lng are provided
    if (radiusKm && lat && lng) {
      const radiusInRadians = parseFloat(radiusKm) / 6378.1;
      query.location = {
        $geoWithin: {
          $centerSphere: [[parseFloat(lng), parseFloat(lat)], radiusInRadians],
        },
      };
    }

    const donations = await Donation.find(query)
      .populate('donorId', 'name email phone donorType')
      .sort({ createdAt: -1 })
      .lean();

    // Lookup donor profiles in batch
    const donorUserIds = donations.map((d) => d.donorId?._id).filter(Boolean);
    const donorProfiles = await DonorProfile.find({ userId: { $in: donorUserIds } }).lean();
    const profileMap = new Map();
    donorProfiles.forEach((p) => profileMap.set(p.userId.toString(), p));

    // Resolve recipient context for personalized matching
    let recipient = null;
    if (req.user && req.user.role === 'RECIPIENT') {
      recipient = await RecipientProfile.findOne({ userId: req.user._id }).lean();
    }
    if (!recipient && (recipientType || dietary || targetCount)) {
      recipient = {
        recipientType: recipientType || '',
        dietaryRestrictions: dietary || '',
        beneficiaryCount: targetCount || '',
        studentCount: targetCount || '',
        residentCount: targetCount || '',
        childrenCount: targetCount || '',
      };
    }

    // Process and enrich real listings
    let processedDonations = donations.map((donation) => {
      const d = donation.toObject ? donation.toObject() : donation;
      const donorProf = d.donorId?._id ? profileMap.get(d.donorId._id.toString()) : null;

      let effectiveLat = lat ? parseFloat(lat) : null;
      let effectiveLng = lng ? parseFloat(lng) : null;

      // Fallback to recipient profile coordinates if not provided in query
      if ((!effectiveLat || !effectiveLng) && recipient?.location?.coordinates && recipient.location.coordinates.length === 2) {
        const [rLng, rLat] = recipient.location.coordinates;
        if (rLat !== 0 || rLng !== 0) {
          effectiveLat = rLat;
          effectiveLng = rLng;
        }
      }

      let distanceKm = null;
      if (effectiveLat && effectiveLng && d.location?.coordinates && d.location.coordinates.length === 2) {
        const [dLng, dLat] = d.location.coordinates;
        if (dLat !== 0 || dLng !== 0) {
          distanceKm = calculateDistanceKm(effectiveLat, effectiveLng, dLat, dLng);
        }
      }

      const donorDetails = {
        donorCategory: donorProf?.donorCategory || (d.donorId?.donorType === 'INDIVIDUAL' ? 'INDIVIDUAL' : 'CERTIFIED_ORGANIZATION'),
        organizationName: donorProf?.organizationName || '',
        organizationType: donorProf?.organizationType || '',
        fullName: donorProf?.fullName || '',
        eventSourceType: donorProf?.eventSourceType || '',
        city: donorProf?.address?.city || d.pickupAddress?.city || '',
      };

      // Privacy protection: Do not expose private residential street addresses on public listings
      const isIndividual = donorDetails.donorCategory === 'INDIVIDUAL';
      const isClaimedByMe = req.user && d.claimedBy && d.claimedBy.toString() === req.user._id.toString();
      const sanitizedAddress = {
        city: d.pickupAddress?.city || '',
        state: d.pickupAddress?.state || '',
        postalCode: d.pickupAddress?.postalCode || '',
        street: isIndividual && !isClaimedByMe
          ? `${d.pickupAddress?.city || 'Neighborhood'} (exact pickup address provided upon claim)`
          : (d.pickupAddress?.street || ''),
      };

      const matchInfo = evaluatePotentialMatch({ ...d, donorProfile: donorDetails }, distanceKm, recipient);

      return {
        ...d,
        pickupAddress: sanitizedAddress,
        distanceKm,
        donorProfile: donorDetails,
        isPotentialMatch: matchInfo.isPotentialMatch,
        matchScore: matchInfo.matchScore,
        matchReasons: matchInfo.matchReasons,
      };
    });

    // Apply distance filter if radiusKm provided
    if (radiusKm && lat && lng) {
      const maxRadius = parseFloat(radiusKm);
      processedDonations = processedDonations.filter(
        (d) => d.distanceKm === null || d.distanceKm <= maxRadius
      );
    }

    // Apply onlyMatched filter
    if (onlyMatched === 'true') {
      processedDonations = processedDonations.filter((d) => d.isPotentialMatch);
    }

    return res.status(200).json({
      success: true,
      disclaimer: 'Matching assists in discovering potentially suitable donations based on institutional profile criteria. FOODLINK does not guarantee suitability, food safety, or dietary compliance.',
      totalAvailable: processedDonations.length,
      donations: processedDonations,
    });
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
    const rawDonations = await Donation.find({ donorId: req.user._id })
      .populate('claimedBy', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    const donationIds = rawDonations.map((d) => d._id);
    const claims = await Claim.find({
      donationId: { $in: donationIds },
      status: { $in: ['CLAIMED', 'PICKUP_PENDING', 'COLLECTED'] },
    })
      .populate('recipientId', 'name email phone')
      .lean();

    const claimsByDonation = {};
    for (const c of claims) {
      claimsByDonation[c.donationId.toString()] = c;
    }

    const donations = rawDonations.map((d) => {
      const claim = claimsByDonation[d._id.toString()];
      return {
        ...d,
        activeClaim: claim
          ? {
              _id: claim._id,
              status: claim.status,
              representative: claim.representative,
              representativeName: claim.representative?.fullName || 'Recipient Representative',
              representativeContact: claim.representative?.contactNumber || '',
              vehicleNumber: claim.representative?.vehicleNumber || '',
              expectedPickupTime: claim.expectedPickupTime,
              scheduledPickupTime: claim.scheduledPickupTime,
              qrSecurityToken: claim.qrSecurityToken,
              recipient: claim.recipientId,
              notes: claim.notes,
            }
          : null,
      };
    });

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

    // Validate foodImageUrl authenticity if supplied
    if (foodImageUrl && !isValidFoodImageUrl(foodImageUrl)) {
      return res.status(400).json({
        message: 'Invalid food image URL. Food images must be securely uploaded through FoodLink.',
      });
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

    // Real event notification dispatch
    notificationService.notifyDonationPosted(newDonation, req.user._id).catch((err) => {
      console.error('Failed to dispatch donor notification:', err.message);
    });
    notificationService.notifySuitableFoodAvailable(newDonation).catch((err) => {
      console.error('Failed to dispatch recipient discovery notification:', err.message);
    });

    // Real-time synchronization broadcast
    realtimeSync.notifyFoodPosted(newDonation._id);
    realtimeSync.notifyNotificationUpdate();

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

    // Validate foodImageUrl authenticity if supplied
    if (foodImageUrl !== undefined && foodImageUrl !== null && !isValidFoodImageUrl(foodImageUrl)) {
      return res.status(400).json({
        message: 'Invalid food image URL. Food images must be securely uploaded through FoodLink.',
      });
    }

    if (foodImagePublicId !== undefined) {
      const oldPublicId = donation.foodImagePublicId;
      // If the image was replaced or removed, clean up old asset from Cloudinary
      if (oldPublicId && oldPublicId !== foodImagePublicId) {
        deleteFoodImage(oldPublicId).catch((delErr) => {
          console.warn('Failed to clean up replaced Cloudinary image:', delErr?.message);
        });
      }
      donation.foodImagePublicId = foodImagePublicId || null;
    }

    if (foodImageUrl !== undefined) {
      donation.foodImageUrl = foodImageUrl || null;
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
        notificationService.createNotification({
          userId: donation.claimedBy,
          title: 'Donation cancelled',
          message: `The surplus food listing "${donation.foodName}" was cancelled by the donor.`,
          type: 'DONATION_CANCELLED',
          relatedEntityType: 'DONATION',
          relatedEntityId: donation._id,
        }).catch((notifErr) => {
          console.error('Failed to dispatch cancellation notification:', notifErr.message);
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Claimed food listing has been cancelled and recipient notified.',
        donation,
      });
    }

    // Safe cancellation / soft status mechanism: Preserve historical record for audit/analytics and prevent broken references
    const imagePublicIdToDelete = donation.foodImagePublicId;
    donation.status = 'CANCELLED';
    await donation.save();

    // Clean up associated Cloudinary image asset
    if (imagePublicIdToDelete) {
      deleteFoodImage(imagePublicIdToDelete).catch((delErr) => {
        console.warn('Failed to clean up Cloudinary asset on donation cancellation:', delErr?.message);
      });
      donation.foodImageUrl = null;
      donation.foodImagePublicId = null;
      await donation.save();
    }

    // Real-time synchronization broadcast
    realtimeSync.notifyFoodClaimed(donation._id);
    realtimeSync.notifyNotificationUpdate();

    return res.status(200).json({
      success: true,
      message: 'Surplus food listing cancelled successfully.',
      donation,
    });
  } catch (error) {
    console.error('Error deleting donation:', error);
    return res.status(500).json({ message: 'Failed to cancel donation: ' + error.message });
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

    // Broadcast real-time removal
    realtimeSync.notifyFoodClaimed(donation._id);
    realtimeSync.notifyNotificationUpdate();

    return res.status(200).json({ success: true, message: 'Donation listing cancelled.', donation });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to cancel donation.' });
  }
});

module.exports = router;
