const express = require('express');
const router = express.Router();
const RecipientProfile = require('../models/RecipientProfile');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// Haversine formula for distance in km
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const nLat1 = parseFloat(lat1);
  const nLat2 = parseFloat(lat2);
  if (isNaN(nLat1) || isNaN(lon1) || isNaN(nLat2) || isNaN(lon2)) return null;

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

/**
 * GET /api/recipients
 * Public / Donor endpoint to discover real registered recipient organizations.
 * Strictest real-data policy: All data is queried directly from MongoDB RecipientProfile.
 * Supports geospatial bounding and distance calculation if lat/lng are provided.
 */
router.get('/', async (req, res) => {
  try {
    const { recipientType, city, search, lat, lng, radiusKm } = req.query;

    const query = {};

    if (recipientType && recipientType !== 'All') {
      query.recipientType = recipientType;
    }

    if (city && city.trim()) {
      query['address.city'] = { $regex: city.trim(), $options: 'i' };
    }

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { organizationName: { $regex: term, $options: 'i' } },
        { serviceArea: { $regex: term, $options: 'i' } },
        { foodRequirements: { $regex: term, $options: 'i' } },
        { 'address.city': { $regex: term, $options: 'i' } },
      ];
    }

    // Geospatial filter using 2dsphere index if radiusKm provided
    if (radiusKm && lat && lng) {
      const radiusInRadians = parseFloat(radiusKm) / 6378.1;
      query.location = {
        $geoWithin: {
          $centerSphere: [[parseFloat(lng), parseFloat(lat)], radiusInRadians],
        },
      };
    }

    const recipients = await RecipientProfile.find(query)
      .populate('userId', 'email createdAt isEmailVerified')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = recipients.map((r) => {
      const item = r.toObject ? r.toObject() : r;
      let distanceKm = null;
      if (lat && lng && item.location?.coordinates && item.location.coordinates.length === 2) {
        const [rLng, rLat] = item.location.coordinates;
        if (rLat !== 0 || rLng !== 0) {
          distanceKm = calculateDistanceKm(parseFloat(lat), parseFloat(lng), rLat, rLng);
        }
      }
      return {
        ...item,
        distanceKm,
      };
    });

    return res.status(200).json({
      success: true,
      recipients: enriched,
    });
  } catch (error) {
    console.error('Error fetching recipient directory:', error);
    return res.status(500).json({ message: 'Failed to fetch recipient directory.' });
  }
});

/**
 * PUT /api/recipients/profile/location
 * Recipient only: Update organization address and geospatial map location
 */
router.put('/profile/location', requireAuth, requireRole('RECIPIENT'), async (req, res) => {
  try {
    const { street, city, state, postalCode, latitude, longitude } = req.body;

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        message: 'Valid coordinates (latitude between -90 and 90, longitude between -180 and 180) are required.',
      });
    }

    const profile = await RecipientProfile.findOne({ userId: req.user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Recipient profile not found.' });
    }

    profile.address = {
      street: (street || profile.address?.street || '').trim(),
      city: (city || profile.address?.city || '').trim(),
      state: (state || profile.address?.state || '').trim(),
      postalCode: (postalCode || profile.address?.postalCode || '').trim(),
    };
    profile.location = {
      type: 'Point',
      coordinates: [lng, lat],
    };

    await profile.save();

    return res.status(200).json({
      success: true,
      message: 'Organization location updated successfully.',
      profile,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update organization location: ' + error.message });
  }
});

/**
 * GET /api/recipients/:id
 * Retrieve details for a single registered recipient organization.
 */
router.get('/:id', async (req, res) => {
  try {
    const recipient = await RecipientProfile.findById(req.params.id)
      .populate('userId', 'email createdAt isEmailVerified');

    if (!recipient) {
      return res.status(404).json({ message: 'Recipient organization not found.' });
    }

    return res.status(200).json({ recipient });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch recipient details.' });
  }
});

module.exports = router;
