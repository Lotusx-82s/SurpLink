const express = require('express');
const router = express.Router();
const leaderboardService = require('../services/leaderboardService');

/**
 * GET /api/leaderboard
 * Computes strictly real leaderboards dynamically through MongoDB aggregation.
 * Supports:
 * - Top 10 Donors (All, Individual, Certified; National, State, City)
 * - Top 10 Recipients (All types, specific type; National, State, City)
 * - Top 10 Cities (Location-linked completed activity)
 * - Periods: Weekly, Monthly, Lifetime
 */
router.get('/', async (req, res) => {
  try {
    const {
      type = 'all',
      period = 'lifetime',
      category = 'all',
      scope = 'national',
      city = '',
      state = '',
      recipientType = 'all',
    } = req.query;

    const normalizedPeriod = ['weekly', 'monthly', 'lifetime'].includes(period.toLowerCase())
      ? period.toLowerCase()
      : 'lifetime';

    const normalizedScope = ['national', 'state', 'city'].includes(scope.toLowerCase())
      ? scope.toLowerCase()
      : 'national';

    const normalizedCategory = ['all', 'individual', 'certified'].includes(category.toLowerCase())
      ? category.toLowerCase()
      : 'all';

    const fetchDonors = type === 'all' || type === 'donors';
    const fetchRecipients = type === 'all' || type === 'recipients';
    const fetchCities = type === 'all' || type === 'cities';

    const [topDonors, topRecipients, topCities] = await Promise.all([
      fetchDonors
        ? leaderboardService.getTopDonors({
            period: normalizedPeriod,
            category: normalizedCategory,
            scope: normalizedScope,
            city,
            state,
            limit: 10,
          })
        : Promise.resolve([]),
      fetchRecipients
        ? leaderboardService.getTopRecipients({
            period: normalizedPeriod,
            recipientType,
            scope: normalizedScope,
            city,
            state,
            limit: 10,
          })
        : Promise.resolve([]),
      fetchCities
        ? leaderboardService.getTopCities({
            period: normalizedPeriod,
            limit: 10,
          })
        : Promise.resolve([]),
    ]);

    const hasData =
      (topDonors && topDonors.length > 0) ||
      (topRecipients && topRecipients.length > 0) ||
      (topCities && topCities.length > 0);

    return res.status(200).json({
      success: true,
      hasData,
      message: hasData
        ? 'Leaderboard calculated from verified MongoDB transactions.'
        : 'No leaderboard data yet.',
      period: normalizedPeriod,
      scope: normalizedScope,
      category: normalizedCategory,
      topDonors,
      topRecipients,
      topCities,
      totalDonorsRanked: topDonors.length,
      totalRecipientsRanked: topRecipients.length,
      totalCitiesRanked: topCities.length,
    });
  } catch (error) {
    console.error('Error generating leaderboard:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to compute leaderboard: ' + error.message,
    });
  }
});

/**
 * GET /api/leaderboard/locations
 * Returns available real cities and states for dynamic location-based filters.
 */
router.get('/locations', async (req, res) => {
  try {
    const locations = await leaderboardService.getAvailableLocations();
    return res.status(200).json({
      success: true,
      ...locations,
    });
  } catch (error) {
    console.error('Error fetching leaderboard locations:', error);
    return res.status(500).json({
      success: false,
      cities: [],
      states: [],
    });
  }
});

module.exports = router;
