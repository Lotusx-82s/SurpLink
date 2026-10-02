const CollectionRecord = require('../models/CollectionRecord');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');

/**
 * Builds date match criteria based on the selected time period.
 * Periods supported: 'weekly' (last 7 days), 'monthly' (last 30 days), 'lifetime' (all time).
 */
function buildDateMatch(period) {
  const normalized = (period || 'lifetime').toLowerCase();
  const now = new Date();

  if (normalized === 'weekly') {
    return {
      collectedAt: {
        $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      },
    };
  }

  if (normalized === 'monthly') {
    return {
      collectedAt: {
        $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      },
    };
  }

  // Lifetime
  return {};
}

/**
 * 1. TOP 10 DONORS
 * Categories: 'all' | 'individual' | 'certified'
 * Scope: 'national' | 'state' | 'city'
 */
async function getTopDonors({
  period = 'lifetime',
  category = 'all',
  scope = 'national',
  city = '',
  state = '',
  limit = 10,
} = {}) {
  const dateMatch = buildDateMatch(period);

  const pipeline = [
    { $match: dateMatch },
    {
      $group: {
        _id: '$donorId',
        completedCollections: { $sum: 1 },
        totalQuantity: { $sum: '$quantityCollected' },
        lastActive: { $max: '$collectedAt' },
      },
    },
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
  ];

  // Category filter stage
  const normalizedCategory = (category || 'all').toLowerCase();
  const categoryMatch = {};

  if (normalizedCategory === 'individual') {
    categoryMatch['donorProfile.donorCategory'] = 'INDIVIDUAL';
  } else if (normalizedCategory === 'certified') {
    categoryMatch.$or = [
      { 'donorProfile.verificationStatus': 'VERIFIED' },
      { 'donorProfile.aadhaarVerified': true },
      { 'donorUser.aadhaarVerified': true },
    ];
  }

  if (Object.keys(categoryMatch).length > 0) {
    pipeline.push({ $match: categoryMatch });
  }

  // Geographic scope filter stage (national, state, city)
  const normalizedScope = (scope || 'national').toLowerCase();
  const locationMatch = {};

  if (normalizedScope === 'city' && city && city.trim()) {
    locationMatch['donorProfile.address.city'] = new RegExp(`^${city.trim()}$`, 'i');
  } else if ((normalizedScope === 'state' || normalizedScope === 'city') && state && state.trim()) {
    locationMatch['donorProfile.address.state'] = new RegExp(`^${state.trim()}$`, 'i');
  }

  if (Object.keys(locationMatch).length > 0) {
    pipeline.push({ $match: locationMatch });
  }

  // Projection and formatting
  pipeline.push(
    {
      $project: {
        _id: 1,
        completedCollections: 1,
        totalQuantity: 1,
        lastActive: 1,
        displayName: {
          $ifNull: [
            { $arrayElemAt: ['$donorProfile.organizationName', 0] },
            { $arrayElemAt: ['$donorProfile.fullName', 0] },
            { $arrayElemAt: ['$donorUser.name', 0] },
            { $arrayElemAt: ['$donorUser.email', 0] },
          ],
        },
        donorCategory: {
          $ifNull: [{ $arrayElemAt: ['$donorProfile.donorCategory', 0] }, 'INDIVIDUAL'],
        },
        city: {
          $ifNull: [{ $arrayElemAt: ['$donorProfile.address.city', 0] }, ''],
        },
        state: {
          $ifNull: [{ $arrayElemAt: ['$donorProfile.address.state', 0] }, ''],
        },
        isCertified: {
          $or: [
            { $eq: [{ $arrayElemAt: ['$donorProfile.verificationStatus', 0] }, 'VERIFIED'] },
            { $eq: [{ $arrayElemAt: ['$donorProfile.aadhaarVerified', 0] }, true] },
            { $eq: [{ $arrayElemAt: ['$donorUser.aadhaarVerified', 0] }, true] },
          ],
        },
      },
    },
    // Rank strictly by verified completed activity
    { $sort: { completedCollections: -1, totalQuantity: -1 } },
    { $limit: Math.min(Math.max(parseInt(limit, 10) || 10, 1), 25) }
  );

  return CollectionRecord.aggregate(pipeline);
}

/**
 * 2. TOP 10 RECIPIENTS
 * Type filter: 'all' or specific recipientType (NGO, Orphanage, School, etc.)
 * Scope: 'national' | 'state' | 'city'
 */
async function getTopRecipients({
  period = 'lifetime',
  recipientType = 'all',
  scope = 'national',
  city = '',
  state = '',
  limit = 10,
} = {}) {
  const dateMatch = buildDateMatch(period);

  const pipeline = [
    { $match: dateMatch },
    {
      $group: {
        _id: '$recipientId',
        completedCollections: { $sum: 1 },
        totalQuantity: { $sum: '$quantityCollected' },
        beneficiariesServed: { $sum: '$beneficiariesServedEstimate' },
        lastActive: { $max: '$collectedAt' },
      },
    },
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
  ];

  // Recipient Type filter
  const normalizedType = (recipientType || 'all').trim();
  if (normalizedType && normalizedType.toLowerCase() !== 'all') {
    pipeline.push({
      $match: {
        'recipientProfile.recipientType': new RegExp(`^${normalizedType}$`, 'i'),
      },
    });
  }

  // Geographic scope filter
  const normalizedScope = (scope || 'national').toLowerCase();
  const locationMatch = {};

  if (normalizedScope === 'city' && city && city.trim()) {
    locationMatch['recipientProfile.address.city'] = new RegExp(`^${city.trim()}$`, 'i');
  } else if ((normalizedScope === 'state' || normalizedScope === 'city') && state && state.trim()) {
    locationMatch['recipientProfile.address.state'] = new RegExp(`^${state.trim()}$`, 'i');
  }

  if (Object.keys(locationMatch).length > 0) {
    pipeline.push({ $match: locationMatch });
  }

  // Projection
  pipeline.push(
    {
      $project: {
        _id: 1,
        completedCollections: 1,
        totalQuantity: 1,
        beneficiariesServed: 1,
        lastActive: 1,
        displayName: {
          $ifNull: [
            { $arrayElemAt: ['$recipientProfile.organizationName', 0] },
            { $arrayElemAt: ['$recipientUser.name', 0] },
            { $arrayElemAt: ['$recipientUser.email', 0] },
          ],
        },
        recipientType: {
          $ifNull: [{ $arrayElemAt: ['$recipientProfile.recipientType', 0] }, 'NGO'],
        },
        city: {
          $ifNull: [{ $arrayElemAt: ['$recipientProfile.address.city', 0] }, ''],
        },
        state: {
          $ifNull: [{ $arrayElemAt: ['$recipientProfile.address.state', 0] }, ''],
        },
        isVerified: {
          $ifNull: [{ $arrayElemAt: ['$recipientProfile.isVerified', 0] }, false],
        },
      },
    },
    { $sort: { completedCollections: -1, totalQuantity: -1 } },
    { $limit: Math.min(Math.max(parseInt(limit, 10) || 10, 1), 25) }
  );

  return CollectionRecord.aggregate(pipeline);
}

/**
 * 3. TOP 10 CITIES
 * Aggregated from actual location-linked completed activity.
 */
async function getTopCities({ period = 'lifetime', limit = 10 } = {}) {
  const dateMatch = buildDateMatch(period);

  const pipeline = [
    { $match: dateMatch },
    {
      $lookup: {
        from: 'donations',
        localField: 'donationId',
        foreignField: '_id',
        as: 'donation',
      },
    },
    { $unwind: '$donation' },
    {
      $match: {
        'donation.pickupAddress.city': { $exists: true, $ne: '' },
      },
    },
    {
      $group: {
        _id: {
          city: { $trim: { input: '$donation.pickupAddress.city' } },
          state: { $trim: { input: '$donation.pickupAddress.state' } },
        },
        completedCollections: { $sum: 1 },
        totalQuantity: { $sum: '$quantityCollected' },
        beneficiariesServed: { $sum: '$beneficiariesServedEstimate' },
        uniqueDonors: { $addToSet: '$donorId' },
        uniqueRecipients: { $addToSet: '$recipientId' },
      },
    },
    {
      $project: {
        _id: 0,
        city: '$_id.city',
        state: '$_id.state',
        completedCollections: 1,
        totalQuantity: 1,
        beneficiariesServed: 1,
        activeDonors: { $size: '$uniqueDonors' },
        activeRecipients: { $size: '$uniqueRecipients' },
      },
    },
    { $sort: { completedCollections: -1, totalQuantity: -1 } },
    { $limit: Math.min(Math.max(parseInt(limit, 10) || 10, 1), 25) }
  ];

  return CollectionRecord.aggregate(pipeline);
}

/**
 * Retrieves list of distinct cities and states from registered profiles
 * to populate dynamic location dropdowns with real data.
 */
async function getAvailableLocations() {
  const [donorCities, recipientCities, donorStates, recipientStates] = await Promise.all([
    DonorProfile.distinct('address.city'),
    RecipientProfile.distinct('address.city'),
    DonorProfile.distinct('address.state'),
    RecipientProfile.distinct('address.state'),
  ]);

  const cities = Array.from(
    new Set([...donorCities, ...recipientCities].filter(Boolean).map((c) => c.trim()))
  ).sort();

  const states = Array.from(
    new Set([...donorStates, ...recipientStates].filter(Boolean).map((s) => s.trim()))
  ).sort();

  return { cities, states };
}

module.exports = {
  getTopDonors,
  getTopRecipients,
  getTopCities,
  getAvailableLocations,
};
