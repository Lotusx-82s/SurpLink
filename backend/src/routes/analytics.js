const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Donation = require('../models/Donation');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const CollectionRecord = require('../models/CollectionRecord');

// GET /api/analytics/summary (Real database aggregation only - no fake statistics)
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
    ]);

    const totalDonationsCount = await Donation.countDocuments();
    const completionRate = totalDonationsCount > 0
      ? Math.round((completedCollections / totalDonationsCount) * 100)
      : 0;

    return res.status(200).json({
      hasData: totalDonors > 0 || totalRecipients > 0 || totalDonationsCount > 0,
      totalDonors,
      totalRecipients,
      activeDonations,
      completedCollections,
      totalQuantityConnected: totalQuantityAgg[0]?.total || 0,
      beneficiariesServed: totalBeneficiariesAgg[0]?.total || 0,
      completionRate,
      donorTypeDistribution: donorTypeAgg.map((d) => ({ type: d._id, count: d.count })),
      recipientTypeDistribution: recipientTypeAgg.map((r) => ({ type: r._id, count: r.count })),
    });
  } catch (error) {
    console.error('Error computing analytics:', error);
    return res.status(500).json({ message: 'Failed to compute platform analytics.' });
  }
});

module.exports = router;
