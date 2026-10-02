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

// GET /api/analytics/leaderboard (Strictly calculated from actual completed CollectionRecord records)
router.get('/leaderboard', async (req, res) => {
  try {
    const totalCompleted = await CollectionRecord.countDocuments();

    if (totalCompleted === 0) {
      return res.status(200).json({
        hasData: false,
        message: 'Not enough data yet.',
        topDonors: [],
        topRecipients: [],
      });
    }

    // Top Donors derived strictly from actual completed collection records
    const topDonorsAgg = await CollectionRecord.aggregate([
      {
        $group: {
          _id: '$donorId',
          completedCollections: { $sum: 1 },
          totalQuantity: { $sum: '$quantityCollected' },
        },
      },
      { $sort: { completedCollections: -1, totalQuantity: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'donorprofiles',
          localField: '_id',
          foreignField: 'userId',
          as: 'donorProfile',
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'donorUser',
        },
      },
      {
        $project: {
          _id: 1,
          completedCollections: 1,
          totalQuantity: 1,
          displayName: {
            $ifNull: [
              { $arrayElemAt: ['$donorProfile.organizationName', 0] },
              { $arrayElemAt: ['$donorProfile.fullName', 0] },
              { $arrayElemAt: ['$donorUser.email', 0] },
            ],
          },
          category: { $arrayElemAt: ['$donorProfile.donorCategory', 0] },
          city: { $arrayElemAt: ['$donorProfile.address.city', 0] },
        },
      },
    ]);

    // Top Recipients derived strictly from actual completed collection records
    const topRecipientsAgg = await CollectionRecord.aggregate([
      {
        $group: {
          _id: '$recipientId',
          completedCollections: { $sum: 1 },
          totalQuantity: { $sum: '$quantityCollected' },
          beneficiariesServed: { $sum: '$beneficiariesServedEstimate' },
        },
      },
      { $sort: { completedCollections: -1, totalQuantity: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'recipientprofiles',
          localField: '_id',
          foreignField: 'userId',
          as: 'recipientProfile',
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'recipientUser',
        },
      },
      {
        $project: {
          _id: 1,
          completedCollections: 1,
          totalQuantity: 1,
          beneficiariesServed: 1,
          displayName: {
            $ifNull: [
              { $arrayElemAt: ['$recipientProfile.organizationName', 0] },
              { $arrayElemAt: ['$recipientUser.email', 0] },
            ],
          },
          recipientType: { $arrayElemAt: ['$recipientProfile.recipientType', 0] },
          city: { $arrayElemAt: ['$recipientProfile.address.city', 0] },
        },
      },
    ]);

    const hasData = topDonorsAgg.length > 0 || topRecipientsAgg.length > 0;

    return res.status(200).json({
      hasData,
      message: hasData ? 'Leaderboard calculated from completed transactions.' : 'Not enough data yet.',
      topDonors: topDonorsAgg,
      topRecipients: topRecipientsAgg,
    });
  } catch (error) {
    console.error('Error generating leaderboard:', error);
    return res.status(500).json({ message: 'Failed to compute leaderboard.' });
  }
});

module.exports = router;
