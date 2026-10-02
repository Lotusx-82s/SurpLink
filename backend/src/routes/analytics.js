const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Donation = require('../models/Donation');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const CollectionRecord = require('../models/CollectionRecord');

// GET /api/analytics/summary (Strictly real MongoDB aggregation only - zero fake statistics)
router.get('/summary', async (req, res) => {
  try {
    const [
      totalDonors,
      totalRecipients,
      activeDonations,
      completedCollections,
      totalQuantityAgg,
      totalBeneficiariesAgg,
      donorTypeAgg,
      recipientTypeAgg,
      foodCategoryAgg,
    ] = await Promise.all([
      User.countDocuments({ role: 'DONOR' }),
      User.countDocuments({ role: 'RECIPIENT' }),
      Donation.countDocuments({ status: 'AVAILABLE' }),
      CollectionRecord.countDocuments(),
      CollectionRecord.aggregate([
        { $group: { _id: null, total: { $sum: '$quantityCollected' } } },
      ]),
      CollectionRecord.aggregate([
        { $group: { _id: null, total: { $sum: '$beneficiariesServedEstimate' } } },
      ]),
      DonorProfile.aggregate([
        { $group: { _id: '$donorCategory', count: { $sum: 1 } } },
      ]),
      RecipientProfile.aggregate([
        { $group: { _id: '$recipientType', count: { $sum: 1 } } },
      ]),
      Donation.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
    ]);

    const totalDonationsCount = await Donation.countDocuments();
    const completionRate = totalDonationsCount > 0
      ? Math.round((completedCollections / totalDonationsCount) * 100)
      : 0;

    const hasData = totalDonors > 0 || totalRecipients > 0 || totalDonationsCount > 0 || completedCollections > 0;

    return res.status(200).json({
      hasData,
      totalDonors,
      totalRecipients,
      totalDonationsCount,
      activeDonations,
      completedCollections,
      totalQuantityConnected: totalQuantityAgg[0]?.total || 0,
      beneficiariesServed: totalBeneficiariesAgg[0]?.total || 0,
      completionRate,
      donorTypeDistribution: donorTypeAgg.map((d) => ({ type: d._id, count: d.count })),
      recipientTypeDistribution: recipientTypeAgg.map((r) => ({ type: r._id, count: r.count })),
      foodCategoryDistribution: foodCategoryAgg.map((f) => ({ category: f._id, count: f.count })),
    });
  } catch (error) {
    console.error('Error computing analytics:', error);
    return res.status(500).json({ message: 'Failed to compute platform analytics.' });
  }
});

const leaderboardService = require('../services/leaderboardService');

// GET /api/analytics/leaderboard (Strictly calculated from actual completed CollectionRecord records)
router.get('/leaderboard', async (req, res) => {
  try {
    const {
      period = 'lifetime',
      category = 'all',
      scope = 'national',
      city = '',
      state = '',
      recipientType = 'all',
    } = req.query;

    const [topDonors, topRecipients, topCities] = await Promise.all([
      leaderboardService.getTopDonors({ period, category, scope, city, state, limit: 10 }),
      leaderboardService.getTopRecipients({ period, recipientType, scope, city, state, limit: 10 }),
      leaderboardService.getTopCities({ period, limit: 10 }),
    ]);

    const hasData =
      (topDonors && topDonors.length > 0) ||
      (topRecipients && topRecipients.length > 0) ||
      (topCities && topCities.length > 0);

    return res.status(200).json({
      hasData,
      message: hasData
        ? 'Leaderboard calculated from completed transactions in MongoDB.'
        : 'Not enough data yet.',
      topDonors,
      topRecipients,
      topCities,
    });
  } catch (error) {
    console.error('Error generating leaderboard in analytics:', error);
    return res.status(500).json({ message: 'Failed to compute leaderboard.' });
  }
});

module.exports = router;
