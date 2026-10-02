const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const CollectionRecord = require('../models/CollectionRecord');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const Report = require('../models/Report');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// All admin routes require ADMIN role
router.use(requireAuth, requireRole('ADMIN'));

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
    return res.status(200).json({ users });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch users.' });
  }
});

// GET /api/admin/donations
router.get('/donations', async (req, res) => {
  try {
    const donations = await Donation.find()
      .populate('donorId', 'email phone')
      .populate('claimedBy', 'email phone')
      .sort({ createdAt: -1 });
    return res.status(200).json({ donations });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch donations.' });
  }
});

// GET /api/admin/claims
router.get('/claims', async (req, res) => {
  try {
    const claims = await Claim.find()
      .populate('donationId')
      .populate('recipientId', 'email')
      .populate('donorId', 'email')
      .sort({ createdAt: -1 });
    return res.status(200).json({ claims });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch claims.' });
  }
});

// GET /api/admin/collections
router.get('/collections', async (req, res) => {
  try {
    const collections = await CollectionRecord.find()
      .populate('donationId')
      .populate('donorId', 'email')
      .populate('recipientId', 'email')
      .sort({ collectedAt: -1 });
    return res.status(200).json({ collections });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch collection records.' });
  }
});

// GET /api/admin/volunteers
router.get('/volunteers', async (req, res) => {
  try {
    const VolunteerProfile = require('../models/VolunteerProfile');
    const volunteers = await VolunteerProfile.find()
      .populate('userId', 'email phone accountStatus createdAt')
      .populate('activeAssignmentId')
      .sort({ createdAt: -1 });
    return res.status(200).json({ volunteers });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch volunteers: ' + error.message });
  }
});

// GET /api/admin/volunteer-requests
router.get('/volunteer-requests', async (req, res) => {
  try {
    const VolunteerRequest = require('../models/VolunteerRequest');
    const requests = await VolunteerRequest.find()
      .populate('donationId')
      .populate('recipientId', 'name email phone')
      .populate('assignedVolunteerId', 'name email phone')
      .populate('claimId')
      .sort({ requestedAt: -1 });
    return res.status(200).json({ requests });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch volunteer requests: ' + error.message });
  }
});

module.exports = router;
