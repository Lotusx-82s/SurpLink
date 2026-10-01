const express = require('express');
const router = express.Router();
const Donation = require('../models/Donation');
const DonorProfile = require('../models/DonorProfile');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// GET /api/donations/available (Public or Recipient discover)
router.get('/available', async (req, res) => {
  try {
    const { category, search, lat, lng, radiusKm } = req.query;
    const query = { status: 'AVAILABLE' };

    if (category) {
      query.category = category;
    }

    if (search) {
      query.foodName = { $regex: search, $options: 'i' };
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
      .populate('donorId', 'email phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({ donations });
  } catch (error) {
    console.error('Error fetching available donations:', error);
    return res.status(500).json({ message: 'Failed to fetch donations.' });
  }
});

// GET /api/donations/my (Donor only)
router.get('/my', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    const donations = await Donation.find({ donorId: req.user._id })
      .populate('claimedBy', 'email phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({ donations });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch your donations.' });
  }
});

// GET /api/donations/:id
router.get('/:id', async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate('donorId', 'email phone')
      .populate('claimedBy', 'email phone');

    if (!donation) {
      return res.status(404).json({ message: 'Donation not found.' });
    }

    // Attach donor profile details for transparency
    const donorProfile = await DonorProfile.findOne({ userId: donation.donorId._id });

    return res.status(200).json({ donation, donorProfile });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch donation.' });
  }
});

// POST /api/donations (Donor only)
router.post('/', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    // Individual donors must complete identity verification before posting food
    const donorProfile = await DonorProfile.findOne({ userId: req.user._id });
    if (
      donorProfile &&
      donorProfile.donorCategory === 'INDIVIDUAL' &&
      donorProfile.verificationStatus !== 'VERIFIED'
    ) {
      return res.status(403).json({
        message: 'Individual donors must complete required identity verification before posting surplus food listings.',
        verificationStatus: donorProfile.verificationStatus,
      });
    }

    const {
      foodName,
      category,
      description,
      quantity,
      unit,
      preparationDateTime,
      bestBeforeDateTime,
      availableUntilDateTime,
      pickupDateTime,
      pickupAddress,
      longitude,
      latitude,
      foodImageUrl,
      ingredients,
      allergens,
      specialInstructions,
      donorChecklist,
    } = req.body;

    if (!foodName || !category || !quantity || !unit || !bestBeforeDateTime || !pickupDateTime) {
      return res.status(400).json({ message: 'Required food donation details are missing.' });
    }

    const defaultChecklist = [
      { item: 'Food was packaged in clean, food-safe containers', isMandatory: true },
      { item: 'Temperature maintained appropriately prior to collection', isMandatory: true },
      { item: 'Smell, appearance, and physical condition verified sound', isMandatory: true },
      { item: 'Allergen and ingredient labels confirmed', isMandatory: false },
    ];

    const finalChecklist = Array.isArray(donorChecklist) && donorChecklist.length > 0
      ? donorChecklist
      : defaultChecklist;

    const coordinates = [
      parseFloat(longitude) || 0,
      parseFloat(latitude) || 0,
    ];

    const newDonation = await Donation.create({
      donorId: req.user._id,
      foodName,
      category,
      description: description || '',
      quantity: Number(quantity),
      unit,
      preparationDateTime: preparationDateTime || new Date(),
      bestBeforeDateTime,
      availableUntilDateTime: availableUntilDateTime || bestBeforeDateTime,
      pickupDateTime,
      pickupAddress: pickupAddress || {},
      location: { type: 'Point', coordinates },
      foodImageUrl: foodImageUrl || null,
      ingredients: Array.isArray(ingredients) ? ingredients : [],
      allergens: Array.isArray(allergens) ? allergens : [],
      specialInstructions: specialInstructions || '',
      donorChecklist: finalChecklist,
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

// PATCH /api/donations/:id/cancel (Donor only)
router.patch('/:id/cancel', requireAuth, requireRole('DONOR'), async (req, res) => {
  try {
    const donation = await Donation.findOne({ _id: req.params.id, donorId: req.user._id });
    if (!donation) {
      return res.status(404).json({ message: 'Donation not found or unauthorized.' });
    }

    if (['COLLECTED', 'COMPLETED'].includes(donation.status)) {
      return res.status(400).json({ message: 'Cannot cancel a completed or collected donation.' });
    }

    donation.status = 'CANCELLED';
    await donation.save();

    return res.status(200).json({ success: true, message: 'Donation listing cancelled.', donation });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to cancel donation.' });
  }
});

module.exports = router;
