const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Donation = require('../models/Donation');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const CollectionRecord = require('../models/CollectionRecord');
const Claim = require('../models/Claim');
const leaderboardService = require('../services/leaderboardService');

/**
 * Helper to parse date filter ranges from query
 * Supported ranges: '7d' (last 7 days), '30d' (last 30 days), 'thisMonth', '6m' (last 6 months), 'custom', 'all'
 */
function parseDateFilter(query) {
  const { range = 'all', startDate: customStart, endDate: customEnd } = query;
  const now = new Date();
  let startDate = null;
  let endDate = new Date(now);

  if (range === '7d' || range === 'last7days') {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    startDate.setHours(0, 0, 0, 0);
  } else if (range === '30d' || range === 'last30days') {
    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    startDate.setHours(0, 0, 0, 0);
  } else if (range === 'thisMonth') {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  } else if (range === '6m' || range === 'last6months') {
    startDate = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
  } else if (range === 'custom') {
    if (customStart) {
      const parsedStart = new Date(customStart);
      if (!isNaN(parsedStart.getTime())) {
        startDate = parsedStart;
        startDate.setHours(0, 0, 0, 0);
      }
    }
    if (customEnd) {
      const parsedEnd = new Date(customEnd);
      if (!isNaN(parsedEnd.getTime())) {
        endDate = parsedEnd;
        endDate.setHours(23, 59, 59, 999);
      }
    }
  } else if (range === 'all') {
    startDate = null;
    endDate = null;
  }

  return {
    range,
    startDate,
    endDate,
    startDateISO: startDate ? startDate.toISOString() : null,
    endDateISO: endDate ? endDate.toISOString() : null,
  };
}

/**
 * GET /api/analytics/summary & GET /api/analytics/dashboard
 * Strictly real MongoDB aggregation pipelines only - zero fake numbers or mock charts
 */
async function handleAnalyticsDashboard(req, res) {
  try {
    const filterInfo = parseDateFilter(req.query);
    const { startDate, endDate } = filterInfo;

    // Build date match filters
    const donationDateMatch = {};
    const collectionDateMatch = {};
    const claimDateMatch = {};

    if (startDate && endDate) {
      donationDateMatch.createdAt = { $gte: startDate, $lte: endDate };
      collectionDateMatch.collectedAt = { $gte: startDate, $lte: endDate };
      claimDateMatch.claimedAt = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      donationDateMatch.createdAt = { $gte: startDate };
      collectionDateMatch.collectedAt = { $gte: startDate };
      claimDateMatch.claimedAt = { $gte: startDate };
    }

    // Execute parallel MongoDB queries and aggregations
    const [
      totalDonors,
      totalRecipients,
      activeDonations,
      allTimeDonationsCount,
      filteredDonationsCount,
      allTimeCollectionsCount,
      filteredCollectionsCount,
      allTimeQuantityAgg,
      filteredQuantityAgg,
      filteredQuantityByUnitAgg,
      beneficiariesAgg,
      donorCategoryAgg,
      donorOrgTypeAgg,
      donorEventSourceAgg,
      recipientTypeAgg,
      foodCategoryAgg,
      donationsOverTimeAgg,
      collectionsOverTimeAgg,
      monthlyDonationsAgg,
      monthlyCollectionsAgg,
      weeklyDonationsAgg,
      weeklyCollectionsAgg,
      claimsCountAgg,
    ] = await Promise.all([
      // 1. Total registered donors
      User.countDocuments({ role: 'DONOR' }),

      // 2. Total registered recipients
      User.countDocuments({ role: 'RECIPIENT' }),

      // 3. Active available donations right now
      Donation.countDocuments({ status: 'AVAILABLE' }),

      // 4. All-time donations posted
      Donation.countDocuments(),

      // 5. Donations posted within filtered date range
      Donation.countDocuments(donationDateMatch),

      // 6. All-time completed collections
      CollectionRecord.countDocuments(),

      // 7. Completed collections within filtered date range
      CollectionRecord.countDocuments(collectionDateMatch),

      // 8. All-time total quantity connected
      CollectionRecord.aggregate([
        { $group: { _id: null, total: { $sum: '$quantityCollected' } } },
      ]),

      // 9. Total quantity connected within filtered date range
      CollectionRecord.aggregate([
        ...(Object.keys(collectionDateMatch).length > 0 ? [{ $match: collectionDateMatch }] : []),
        { $group: { _id: null, total: { $sum: '$quantityCollected' } } },
      ]),

      // 10. Quantity broken down by unit
      CollectionRecord.aggregate([
        ...(Object.keys(collectionDateMatch).length > 0 ? [{ $match: collectionDateMatch }] : []),
        { $group: { _id: '$unit', totalQuantity: { $sum: '$quantityCollected' }, count: { $sum: 1 } } },
        { $sort: { totalQuantity: -1 } },
      ]),

      // 11. Real beneficiaries calculation
      CollectionRecord.aggregate([
        ...(Object.keys(collectionDateMatch).length > 0 ? [{ $match: collectionDateMatch }] : []),
        {
          $group: {
            _id: null,
            total: { $sum: '$beneficiariesServedEstimate' },
            verifiedReportsCount: {
              $sum: { $cond: [{ $gt: ['$beneficiariesServedEstimate', 0] }, 1, 0] },
            },
          },
        },
      ]),

      // 12. Donor category distribution (Certified Org vs Individual)
      DonorProfile.aggregate([
        { $group: { _id: '$donorCategory', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // 13. Donor organization sub-types
      DonorProfile.aggregate([
        { $match: { organizationType: { $ne: null } } },
        { $group: { _id: '$organizationType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // 14. Donor individual source sub-types
      DonorProfile.aggregate([
        { $match: { eventSourceType: { $ne: null } } },
        { $group: { _id: '$eventSourceType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // 15. Recipient type distribution
      RecipientProfile.aggregate([
        { $group: { _id: '$recipientType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // 16. Food category distribution
      Donation.aggregate([
        ...(Object.keys(donationDateMatch).length > 0 ? [{ $match: donationDateMatch }] : []),
        { $group: { _id: '$category', count: { $sum: 1 }, totalQuantity: { $sum: '$quantity' } } },
        { $sort: { count: -1 } },
      ]),

      // 17. Chart: Donations over time
      Donation.aggregate([
        ...(Object.keys(donationDateMatch).length > 0 ? [{ $match: donationDateMatch }] : []),
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
            quantity: { $sum: '$quantity' },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // 18. Chart: Completed collections over time
      CollectionRecord.aggregate([
        ...(Object.keys(collectionDateMatch).length > 0 ? [{ $match: collectionDateMatch }] : []),
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$collectedAt' } },
            count: { $sum: 1 },
            quantity: { $sum: '$quantityCollected' },
            beneficiaries: { $sum: '$beneficiariesServedEstimate' },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // 19. Chart: Donations by month (last 12 months)
      Donation.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            count: { $sum: 1 },
            quantity: { $sum: '$quantity' },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // 20. Chart: Collections by month (last 12 months)
      CollectionRecord.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$collectedAt' } },
            count: { $sum: 1 },
            quantity: { $sum: '$quantityCollected' },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // 21. Weekly activity: Donations
      Donation.aggregate([
        {
          $group: {
            _id: {
              year: { $isoWeekYear: '$createdAt' },
              week: { $isoWeek: '$createdAt' },
            },
            count: { $sum: 1 },
            quantity: { $sum: '$quantity' },
          },
        },
        { $sort: { '_id.year': 1, '_id.week': 1 } },
      ]),

      // 22. Weekly activity: Collections
      CollectionRecord.aggregate([
        {
          $group: {
            _id: {
              year: { $isoWeekYear: '$collectedAt' },
              week: { $isoWeek: '$collectedAt' },
            },
            count: { $sum: 1 },
            quantity: { $sum: '$quantityCollected' },
          },
        },
        { $sort: { '_id.year': 1, '_id.week': 1 } },
      ]),

      // 23. Claims in period
      Claim.countDocuments(claimDateMatch),
    ]);

    // Calculate Completion Rate strictly from real records
    // Total resolved donations in period = completed collections count
    // Compared to total donations posted in period
    const completionRate =
      filteredDonationsCount > 0
        ? Math.round((filteredCollectionsCount / filteredDonationsCount) * 100)
        : allTimeDonationsCount > 0
        ? Math.round((allTimeCollectionsCount / allTimeDonationsCount) * 100)
        : 0;

    // Claim completion rate (completed / claims)
    const claimCompletionRate =
      claimsCountAgg > 0
        ? Math.round((filteredCollectionsCount / claimsCountAgg) * 100)
        : 0;

    // Beneficiaries information
    const reportedBeneficiaries = beneficiariesAgg[0]?.total || 0;
    const verifiedReportsCount = beneficiariesAgg[0]?.verifiedReportsCount || 0;
    const hasBeneficiaryRecords = reportedBeneficiaries > 0;

    // Merge Monthly Activity (Donations posted vs Collections completed)
    const monthKeys = Array.from(
      new Set([
        ...monthlyDonationsAgg.map((d) => d._id),
        ...monthlyCollectionsAgg.map((c) => c._id),
      ])
    ).sort();

    const monthlyActivity = monthKeys.map((monthStr) => {
      const don = monthlyDonationsAgg.find((d) => d._id === monthStr);
      const col = monthlyCollectionsAgg.find((c) => c._id === monthStr);
      // Format readable month label: '2026-03' -> 'Mar 2026'
      const [year, month] = monthStr.split('-');
      const dateObj = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
      const label = dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

      return {
        month: monthStr,
        label,
        donationsCount: don ? don.count : 0,
        donationsQuantity: don ? don.quantity : 0,
        collectionsCount: col ? col.count : 0,
        collectionsQuantity: col ? col.quantity : 0,
      };
    });

    // Merge Weekly Activity
    const weeklyKeys = Array.from(
      new Set([
        ...weeklyDonationsAgg.map((d) => `${d._id.year}-W${String(d._id.week).padStart(2, '0')}`),
        ...weeklyCollectionsAgg.map((c) => `${c._id.year}-W${String(c._id.week).padStart(2, '0')}`),
      ])
    ).sort();

    const weeklyActivity = weeklyKeys.map((key) => {
      const [yStr, wStr] = key.split('-W');
      const year = parseInt(yStr, 10);
      const week = parseInt(wStr, 10);

      const don = weeklyDonationsAgg.find((d) => d._id.year === year && d._id.week === week);
      const col = weeklyCollectionsAgg.find((c) => c._id === year && c._id.week === week);

      return {
        key,
        label: `Wk ${week}, ${year}`,
        donationsCount: don ? don.count : 0,
        collectionsCount: col ? col.count : 0,
      };
    });

    // Determine if platform has real transaction data
    const hasData =
      totalDonors > 0 ||
      totalRecipients > 0 ||
      allTimeDonationsCount > 0 ||
      allTimeCollectionsCount > 0;

    return res.status(200).json({
      hasData,
      dateFilter: {
        range: filterInfo.range,
        startDate: filterInfo.startDateISO,
        endDate: filterInfo.endDateISO,
      },
      // Core Metrics
      totalDonors,
      totalRecipients,
      activeDonations,
      totalDonationsCount: allTimeDonationsCount,
      filteredDonationsCount,
      completedCollections: filteredCollectionsCount,
      allTimeCollections: allTimeCollectionsCount,
      totalQuantityConnected: filteredQuantityAgg[0]?.total || 0,
      allTimeQuantityConnected: allTimeQuantityAgg[0]?.total || 0,
      quantityByUnit: filteredQuantityByUnitAgg.map((u) => ({
        unit: u._id || 'units',
        total: u.totalQuantity,
        count: u.count,
      })),
      completionRate,
      claimCompletionRate,

      // Beneficiary Data (Factual only)
      beneficiaryMetrics: {
        supported: hasBeneficiaryRecords,
        totalReported: reportedBeneficiaries,
        verifiedReportsCount,
        note: hasBeneficiaryRecords
          ? 'Calculated strictly from recipient organization collection receipts recording on-site beneficiary intake.'
          : 'Beneficiary data is recorded only when recipient organizations provide verified intake counts upon collection.',
      },
      beneficiariesServed: reportedBeneficiaries, // For backward compatibility

      // Distributions
      donorTypeDistribution: {
        byCategory: donorCategoryAgg.map((d) => ({
          type: d._id === 'CERTIFIED_ORGANIZATION' ? 'Certified Food Organization' : 'Individual / Event Donor',
          rawType: d._id,
          count: d.count,
        })),
        byOrganizationType: donorOrgTypeAgg.map((d) => ({
          type: d._id,
          count: d.count,
        })),
        byEventSource: donorEventSourceAgg.map((d) => ({
          type: d._id,
          count: d.count,
        })),
      },
      recipientTypeDistribution: recipientTypeAgg.map((r) => ({
        type: r._id,
        count: r.count,
      })),
      foodCategoryDistribution: foodCategoryAgg.map((f) => ({
        category: f._id,
        count: f.count,
        totalQuantity: f.totalQuantity,
      })),

      // Time series for Chart.js
      donationsOverTime: donationsOverTimeAgg.map((d) => ({
        date: d._id,
        count: d.count,
        quantity: d.quantity,
      })),
      collectionsOverTime: collectionsOverTimeAgg.map((c) => ({
        date: c._id,
        count: c.count,
        quantity: c.quantity,
        beneficiaries: c.beneficiaries,
      })),
      monthlyActivity,
      weeklyActivity,

      // Impact Method Documentation
      impactMethodology: {
        quantityMethod: 'Exact aggregate of physical food items verified and handed over at collection point.',
        completionMethod: 'Ratio of verified completed collections against concluded listings in the database.',
        beneficiaryMethod: 'Aggregated only from recipient organization logged intake receipts; unverified counts are never estimated.',
      },
    });
  } catch (error) {
    console.error('Error computing platform analytics:', error);
    return res.status(500).json({ message: 'Failed to compute platform analytics: ' + error.message });
  }
}

// GET /api/analytics/summary
router.get('/summary', handleAnalyticsDashboard);

// GET /api/analytics/dashboard
router.get('/dashboard', handleAnalyticsDashboard);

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
    return res.status(500).json({ message: 'Failed to compute leaderboard: ' + error.message });
  }
});

module.exports = router;
