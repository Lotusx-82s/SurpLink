const express = require('express');
const router = express.Router();
const RecipientProfile = require('../models/RecipientProfile');

/**
 * GET /api/recipients
 * Public / Donor endpoint to discover real registered recipient organizations.
 * Strictest real-data policy: All data is queried directly from MongoDB RecipientProfile.
 * Zero placeholder/fake organizations.
 */
router.get('/', async (req, res) => {
  try {
    const { recipientType, city, search } = req.query;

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

    const recipients = await RecipientProfile.find(query)
      .populate('userId', 'email createdAt isEmailVerified')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      recipients,
    });
  } catch (error) {
    console.error('Error fetching recipient directory:', error);
    return res.status(500).json({ message: 'Failed to fetch recipient directory.' });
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
