const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const User = require('../models/User');
const Donation = require('../models/Donation');
const Claim = require('../models/Claim');
const CollectionRecord = require('../models/CollectionRecord');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const VolunteerProfile = require('../models/VolunteerProfile');
const VolunteerRequest = require('../models/VolunteerRequest');
const Report = require('../models/Report');
const AuditLog = require('../models/AuditLog');
const AadhaarSession = require('../models/AadhaarSession');
const notificationService = require('../services/notificationService');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// Strict backend authorization: ONLY authenticated users with role === 'ADMIN' can access
router.use(requireAuth);
router.use(requireRole('ADMIN'));

// Helper to record admin audit logs
const logAdminAction = async (req, action, details = {}) => {
  try {
    await AuditLog.create({
      userId: req.user._id,
      action,
      ipAddress: req.ip || req.connection?.remoteAddress || '',
      userAgent: req.headers['user-agent'] || '',
      details: {
        adminEmail: req.user.email,
        adminName: req.user.name,
        timestamp: new Date(),
        ...details,
      },
    });
  } catch (err) {
    console.error('Failed to write admin audit log:', err.message);
  }
};

// ==========================================
// 1. GET /api/admin/overview
// Platform summary metrics from real database data
// ==========================================
router.get('/overview', async (req, res) => {
  try {
    const [
      totalUsers,
      totalDonors,
      totalRecipients,
      totalVolunteers,
      totalDonations,
      activeDonations,
      totalClaims,
      completedCollections,
      openReports,
      pendingDonorVerifications,
      pendingRecipientVerifications,
      totalQuantityAgg,
      totalBeneficiariesAgg,
      auditLogsCount,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'DONOR' }),
      User.countDocuments({ role: 'RECIPIENT' }),
      User.countDocuments({ role: 'VOLUNTEER' }),
      Donation.countDocuments(),
      Donation.countDocuments({ status: 'AVAILABLE' }),
      Claim.countDocuments(),
      CollectionRecord.countDocuments(),
      Report.countDocuments({ status: { $in: ['OPEN', 'UNDER_INVESTIGATION'] } }),
      DonorProfile.countDocuments({ verificationStatus: 'PENDING' }),
      RecipientProfile.countDocuments({ verificationStatus: 'PENDING' }),
      CollectionRecord.aggregate([
        { $group: { _id: null, total: { $sum: '$quantityCollected' } } },
      ]),
      CollectionRecord.aggregate([
        { $group: { _id: null, total: { $sum: '$beneficiariesServedEstimate' } } },
      ]),
      AuditLog.countDocuments(),
    ]);

    return res.status(200).json({
      metrics: {
        totalUsers,
        totalDonors,
        totalRecipients,
        totalVolunteers,
        totalDonations,
        activeDonations,
        totalClaims,
        completedCollections,
        openReports,
        pendingVerifications: pendingDonorVerifications + pendingRecipientVerifications,
        totalRescuedKg: totalQuantityAgg[0]?.total || 0,
        totalBeneficiaries: totalBeneficiariesAgg[0]?.total || 0,
        auditLogsCount,
      },
    });
  } catch (error) {
    console.error('Error fetching admin overview:', error);
    return res.status(500).json({ message: 'Failed to fetch overview metrics.' });
  }
});

// ==========================================
// 2. GET /api/admin/users
// Real users list with search & filter
// ==========================================
router.get('/users', async (req, res) => {
  try {
    const { search, role, status } = req.query;
    const query = {};

    if (role && role !== 'ALL') {
      query.role = role.toUpperCase();
    }

    if (status && status !== 'ALL') {
      query.accountStatus = status.toUpperCase();
    }

    if (search && search.trim()) {
      const reg = new RegExp(search.trim(), 'i');
      query.$or = [{ name: reg }, { email: reg }, { phone: reg }];
    }

    // Exclude passwordHash - do not expose sensitive credentials
    const users = await User.find(query)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ users });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch users: ' + error.message });
  }
});

// ==========================================
// 3. PATCH /api/admin/users/:id/status
// Update user account status (ACTIVE / SUSPENDED)
// ==========================================
router.patch('/users/:id/status', async (req, res) => {
  try {
    const { status, reason } = req.body;
    if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Allowed values: ACTIVE, SUSPENDED.' });
    }

    if (req.user._id.equals(req.params.id) && status === 'SUSPENDED') {
      return res.status(400).json({ message: 'Administrators cannot suspend their own account.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const prevStatus = user.accountStatus;
    user.accountStatus = status;
    await user.save();

    await logAdminAction(req, 'ADMIN_USER_STATUS_UPDATE', {
      targetUserId: user._id,
      targetUserEmail: user.email,
      previousStatus: prevStatus,
      newStatus: status,
      reason: reason || 'Administrative action',
    });

    return res.status(200).json({
      success: true,
      message: `User account status updated to ${status}.`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        accountStatus: user.accountStatus,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update user status: ' + error.message });
  }
});

// ==========================================
// 4. GET /api/admin/donors
// Filterable real donors with activity metrics
// ==========================================
router.get('/donors', async (req, res) => {
  try {
    const { donorType, verificationStatus, accountStatus } = req.query;

    const profileFilter = {};
    if (donorType && donorType !== 'ALL') {
      profileFilter.donorCategory = donorType;
    }
    if (verificationStatus && verificationStatus !== 'ALL') {
      profileFilter.verificationStatus = verificationStatus;
    }

    const donorProfiles = await DonorProfile.find(profileFilter)
      .populate('userId', 'name email phone accountStatus createdAt')
      .sort({ createdAt: -1 })
      .lean();

    // Compute activity for each donor
    const enrichedDonors = await Promise.all(
      donorProfiles.map(async (dp) => {
        if (!dp.userId) return null;

        if (accountStatus && accountStatus !== 'ALL' && dp.userId.accountStatus !== accountStatus) {
          return null;
        }

        const [totalDonations, completedDonations] = await Promise.all([
          Donation.countDocuments({ donorId: dp.userId._id }),
          Donation.countDocuments({ donorId: dp.userId._id, status: { $in: ['COLLECTED', 'COMPLETED'] } }),
        ]);

        return {
          _id: dp._id,
          userId: dp.userId._id,
          name: dp.userId.name,
          email: dp.userId.email,
          phone: dp.phone || dp.userId.phone,
          accountStatus: dp.userId.accountStatus,
          donorCategory: dp.donorCategory,
          organizationName: dp.organizationName || '',
          organizationType: dp.organizationType || '',
          registrationNumber: dp.registrationNumber || '',
          supportingDocumentUrl: dp.supportingDocumentUrl || '',
          fullName: dp.fullName || dp.userId.name,
          eventSourceType: dp.eventSourceType || '',
          verificationStatus: dp.verificationStatus,
          verificationReference: dp.verificationReference || '',
          verificationTimestamp: dp.verificationTimestamp,
          city: dp.address?.city || '',
          state: dp.address?.state || '',
          totalDonations,
          completedDonations,
          createdAt: dp.createdAt,
        };
      })
    );

    const validDonors = enrichedDonors.filter(Boolean);
    return res.status(200).json({ donors: validDonors });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch donors: ' + error.message });
  }
});

// ==========================================
// 5. GET /api/admin/recipients
// Filterable real recipients with activity metrics
// ==========================================
router.get('/recipients', async (req, res) => {
  try {
    const { recipientType, verificationStatus } = req.query;

    const filter = {};
    if (recipientType && recipientType !== 'ALL') {
      filter.recipientType = recipientType;
    }
    if (verificationStatus && verificationStatus !== 'ALL') {
      filter.verificationStatus = verificationStatus;
    }

    const profiles = await RecipientProfile.find(filter)
      .populate('userId', 'name email phone accountStatus createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = await Promise.all(
      profiles.map(async (rp) => {
        if (!rp.userId) return null;

        const [totalClaims, completedCollections] = await Promise.all([
          Claim.countDocuments({ recipientId: rp.userId._id }),
          Claim.countDocuments({ recipientId: rp.userId._id, status: 'COLLECTED' }),
        ]);

        return {
          _id: rp._id,
          userId: rp.userId._id,
          organizationName: rp.organizationName,
          recipientType: rp.recipientType,
          customOrgType: rp.customOrgType || '',
          authorizedPersonName: rp.authorizedPersonName,
          authorizedPersonRole: rp.authorizedPersonRole || '',
          email: rp.userId.email,
          phone: rp.phone || rp.userId.phone,
          accountStatus: rp.userId.accountStatus,
          verificationStatus: rp.verificationStatus,
          registrationNumber: rp.registrationNumber || '',
          beneficiaryCount: rp.beneficiaryCount || '',
          receivingCapacity: rp.receivingCapacity || '',
          receivingTime: rp.receivingTime || '',
          city: rp.address?.city || '',
          state: rp.address?.state || '',
          totalClaims,
          completedCollections,
          createdAt: rp.createdAt,
        };
      })
    );

    return res.status(200).json({ recipients: enriched.filter(Boolean) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch recipients: ' + error.message });
  }
});

// ==========================================
// 6. PATCH /api/admin/recipients/:id/verify
// Approve or Reject recipient organization
// ==========================================
router.patch('/recipients/:id/verify', async (req, res) => {
  try {
    const { status, notes } = req.body;
    if (!['VERIFIED', 'REJECTED', 'PENDING'].includes(status)) {
      return res.status(400).json({ message: 'Status must be VERIFIED, REJECTED, or PENDING.' });
    }

    const profile = await RecipientProfile.findById(req.params.id);
    if (!profile) {
      return res.status(404).json({ message: 'Recipient profile not found.' });
    }

    const prevStatus = profile.verificationStatus;
    profile.verificationStatus = status;
    await profile.save();

    await logAdminAction(req, 'ADMIN_RECIPIENT_VERIFICATION_UPDATE', {
      recipientProfileId: profile._id,
      organizationName: profile.organizationName,
      previousStatus: prevStatus,
      newStatus: status,
      notes: notes || '',
    });

    return res.status(200).json({
      success: true,
      message: `Organization verification updated to ${status}.`,
      profile,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update verification status.' });
  }
});

// ==========================================
// 7. GET /api/admin/donations
// Real surplus food listings with status & search
// ==========================================
router.get('/donations', async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status && status !== 'ALL') {
      filter.status = status.toUpperCase();
    }

    if (search && search.trim()) {
      filter.foodName = new RegExp(search.trim(), 'i');
    }

    const donations = await Donation.find(filter)
      .populate('donorId', 'name email phone donorType')
      .populate('claimedBy', 'name email phone recipientType')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ donations });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch donations: ' + error.message });
  }
});

// ==========================================
// 8. PATCH /api/admin/donations/:id/status
// Admin status transition (e.g. CANCELLED, EXPIRED)
// ==========================================
router.patch('/donations/:id/status', async (req, res) => {
  try {
    const { status, reason } = req.body;
    if (!['AVAILABLE', 'CANCELLED', 'EXPIRED'].includes(status)) {
      return res.status(400).json({ message: 'Admin can only set status to AVAILABLE, CANCELLED, or EXPIRED.' });
    }

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ message: 'Donation not found.' });
    }

    const prevStatus = donation.status;
    donation.status = status;
    await donation.save();

    await logAdminAction(req, 'ADMIN_DONATION_STATUS_UPDATE', {
      donationId: donation._id,
      foodName: donation.foodName,
      previousStatus: prevStatus,
      newStatus: status,
      reason: reason || '',
    });

    return res.status(200).json({
      success: true,
      message: `Donation status updated to ${status}.`,
      donation,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update donation status.' });
  }
});

// ==========================================
// 9. GET /api/admin/claims
// Real claims list with collection mode info
// ==========================================
router.get('/claims', async (req, res) => {
  try {
    const { status, collectionMode } = req.query;
    const filter = {};

    if (status && status !== 'ALL') {
      filter.status = status.toUpperCase();
    }

    if (collectionMode && collectionMode !== 'ALL') {
      filter.collectionMode = collectionMode;
    }

    const claims = await Claim.find(filter)
      .populate('donationId')
      .populate('recipientId', 'name email phone')
      .populate('donorId', 'name email phone')
      .populate('volunteerId', 'name email phone')
      .populate('volunteerRequestId')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ claims });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch claims: ' + error.message });
  }
});

// ==========================================
// 10. GET /api/admin/collections
// Real completed collection records
// ==========================================
router.get('/collections', async (req, res) => {
  try {
    const collections = await CollectionRecord.find()
      .populate('donationId')
      .populate('donorId', 'name email phone')
      .populate('recipientId', 'name email phone')
      .populate('volunteerId', 'name email phone')
      .sort({ collectedAt: -1 })
      .lean();

    return res.status(200).json({ collections });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch collection records.' });
  }
});

// ==========================================
// 11. GET /api/admin/verification
// Verification management without exposing raw Aadhaar numbers
// ==========================================
router.get('/verification', async (req, res) => {
  try {
    // 1. Individual Donors (Aadhaar verification state)
    // NOTE: Raw Aadhaar is NEVER stored or displayed. Only referenceId, last4, maskedMobile are shown.
    const individualDonors = await DonorProfile.find({ donorCategory: 'INDIVIDUAL' })
      .populate('userId', 'name email phone createdAt')
      .sort({ createdAt: -1 })
      .lean();

    // 2. Certified Organization Donors
    const certifiedDonors = await DonorProfile.find({ donorCategory: 'CERTIFIED_ORGANIZATION' })
      .populate('userId', 'name email phone createdAt')
      .sort({ createdAt: -1 })
      .lean();

    // 3. Recipient Organizations
    const recipients = await RecipientProfile.find()
      .populate('userId', 'name email phone createdAt')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      individualDonors: individualDonors.map((d) => ({
        _id: d._id,
        userId: d.userId?._id,
        name: d.fullName || d.userId?.name,
        email: d.userId?.email,
        phone: d.phone || d.userId?.phone,
        city: d.address?.city,
        verificationStatus: d.verificationStatus,
        verificationReference: d.verificationReference || '',
        verificationTimestamp: d.verificationTimestamp,
        createdAt: d.createdAt,
      })),
      certifiedDonors: certifiedDonors.map((d) => ({
        _id: d._id,
        userId: d.userId?._id,
        organizationName: d.organizationName,
        organizationType: d.organizationType,
        authorizedPersonName: d.authorizedPersonName,
        email: d.userId?.email,
        phone: d.phone || d.userId?.phone,
        registrationNumber: d.registrationNumber,
        supportingDocumentUrl: d.supportingDocumentUrl,
        verificationStatus: d.verificationStatus || 'NOT_REQUIRED',
        createdAt: d.createdAt,
      })),
      recipients: recipients.map((r) => ({
        _id: r._id,
        userId: r.userId?._id,
        organizationName: r.organizationName,
        recipientType: r.recipientType,
        authorizedPersonName: r.authorizedPersonName,
        email: r.userId?.email,
        phone: r.phone || r.userId?.phone,
        registrationNumber: r.registrationNumber,
        verificationStatus: r.verificationStatus,
        createdAt: r.createdAt,
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch verification records: ' + error.message });
  }
});

// ==========================================
// 12. POST /api/admin/verification/review
// Review and update verification status
// ==========================================
router.post('/verification/review', async (req, res) => {
  try {
    const { targetType, targetId, status, notes } = req.body;
    if (!['DONOR', 'RECIPIENT'].includes(targetType) || !['VERIFIED', 'REJECTED', 'PENDING'].includes(status)) {
      return res.status(400).json({ message: 'Invalid targetType or verification status.' });
    }

    let profile = null;
    let targetUserId = null;

    if (targetType === 'DONOR') {
      profile = await DonorProfile.findById(targetId);
      if (!profile) return res.status(404).json({ message: 'Donor profile not found.' });
      profile.verificationStatus = status;
      if (status === 'VERIFIED') profile.verificationTimestamp = new Date();
      await profile.save();
      targetUserId = profile.userId;

      await User.findByIdAndUpdate(targetUserId, {
        aadhaarVerified: status === 'VERIFIED',
      });
    } else if (targetType === 'RECIPIENT') {
      profile = await RecipientProfile.findById(targetId);
      if (!profile) return res.status(404).json({ message: 'Recipient profile not found.' });
      profile.verificationStatus = status;
      await profile.save();
      targetUserId = profile.userId;
    }

    if (targetUserId) {
      notificationService.notifyVerificationStatus(targetUserId, status, notes || '').catch((e) =>
        console.error('Error notifying user of verification change:', e.message)
      );
    }

    await logAdminAction(req, 'ADMIN_VERIFICATION_REVIEW', {
      targetType,
      targetId,
      newStatus: status,
      notes: notes || '',
    });

    return res.status(200).json({
      success: true,
      message: `Verification status updated to ${status}.`,
      profile,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to review verification: ' + error.message });
  }
});

// ==========================================
// 13. GET /api/admin/analytics
// Comprehensive platform analytics
// ==========================================
router.get('/analytics', async (req, res) => {
  try {
    const [
      categoryBreakdown,
      donorTypeBreakdown,
      recipientTypeBreakdown,
      donationStatusBreakdown,
      collectionSummary,
    ] = await Promise.all([
      Donation.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 }, totalQty: { $sum: '$quantity' } } },
        { $sort: { count: -1 } },
      ]),
      DonorProfile.aggregate([
        { $group: { _id: '$donorCategory', count: { $sum: 1 } } },
      ]),
      RecipientProfile.aggregate([
        { $group: { _id: '$recipientType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Donation.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      CollectionRecord.aggregate([
        {
          $group: {
            _id: null,
            totalQuantity: { $sum: '$quantityCollected' },
            totalBeneficiaries: { $sum: '$beneficiariesServedEstimate' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    return res.status(200).json({
      categoryBreakdown,
      donorTypeBreakdown,
      recipientTypeBreakdown,
      donationStatusBreakdown,
      collectionSummary: collectionSummary[0] || { totalQuantity: 0, totalBeneficiaries: 0, count: 0 },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch admin analytics: ' + error.message });
  }
});

// ==========================================
// 14. GET /api/admin/leaderboard
// Admin view of platform rankings
// ==========================================
router.get('/leaderboard', async (req, res) => {
  try {
    const topDonors = await CollectionRecord.aggregate([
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
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'donorprofiles',
          localField: '_id',
          foreignField: 'userId',
          as: 'profile',
        },
      },
      { $unwind: { path: '$profile', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          name: '$user.name',
          email: '$user.email',
          donorCategory: '$profile.donorCategory',
          city: '$profile.address.city',
          completedCollections: 1,
          totalQuantity: 1,
        },
      },
    ]);

    const topRecipients = await CollectionRecord.aggregate([
      {
        $group: {
          _id: '$recipientId',
          completedCollections: { $sum: 1 },
          totalQuantity: { $sum: '$quantityCollected' },
          totalBeneficiaries: { $sum: '$beneficiariesServedEstimate' },
        },
      },
      { $sort: { completedCollections: -1, totalQuantity: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'recipientprofiles',
          localField: '_id',
          foreignField: 'userId',
          as: 'profile',
        },
      },
      { $unwind: { path: '$profile', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          name: '$profile.organizationName',
          recipientType: '$profile.recipientType',
          city: '$profile.address.city',
          completedCollections: 1,
          totalQuantity: 1,
          totalBeneficiaries: 1,
        },
      },
    ]);

    return res.status(200).json({ topDonors, topRecipients });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch leaderboard: ' + error.message });
  }
});

// ==========================================
// 15. GET /api/admin/reports
// Actual reported incident/content records
// ==========================================
router.get('/reports', async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'ALL') {
      filter.status = status.toUpperCase();
    }

    const reports = await Report.find(filter)
      .populate('reporterId', 'name email phone role')
      .populate('resolvedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ reports });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch reports: ' + error.message });
  }
});

// ==========================================
// 16. POST /api/admin/reports
// Create a real report record
// ==========================================
router.post('/reports', async (req, res) => {
  try {
    const { targetType, targetId, reason, details } = req.body;
    if (!targetType || !targetId || !reason) {
      return res.status(400).json({ message: 'Target type, target ID, and reason are required.' });
    }

    const report = await Report.create({
      reporterId: req.user._id,
      targetType,
      targetId,
      reason,
      details: details?.trim() || '',
      status: 'OPEN',
    });

    await logAdminAction(req, 'REPORT_CREATED', {
      reportId: report._id,
      targetType,
      targetId,
      reason,
    });

    return res.status(201).json({
      success: true,
      message: 'Report submitted successfully.',
      report,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create report: ' + error.message });
  }
});

// ==========================================
// 17. PATCH /api/admin/reports/:id
// Update report status (e.g. RESOLVED, DISMISSED)
// ==========================================
router.patch('/reports/:id', async (req, res) => {
  try {
    const { status, notes } = req.body;
    if (!['OPEN', 'UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'].includes(status)) {
      return res.status(400).json({ message: 'Invalid report status.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    const prevStatus = report.status;
    report.status = status;
    if (['RESOLVED', 'DISMISSED'].includes(status)) {
      report.resolvedBy = req.user._id;
    }
    await report.save();

    await logAdminAction(req, 'ADMIN_REPORT_STATUS_UPDATE', {
      reportId: report._id,
      previousStatus: prevStatus,
      newStatus: status,
      notes: notes || '',
    });

    return res.status(200).json({
      success: true,
      message: `Report status updated to ${status}.`,
      report,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update report status.' });
  }
});

// ==========================================
// 18. GET /api/admin/audit-logs
// Chronological real audit trail
// ==========================================
router.get('/audit-logs', async (req, res) => {
  try {
    const { action, limit = 50 } = req.query;
    const filter = {};
    if (action && action !== 'ALL') {
      filter.action = action;
    }

    const logs = await AuditLog.find(filter)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit, 10) || 50, 150))
      .lean();

    return res.status(200).json({ logs });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch audit logs: ' + error.message });
  }
});

// ==========================================
// 19. GET /api/admin/volunteers
// ==========================================
router.get('/volunteers', async (req, res) => {
  try {
    const volunteers = await VolunteerProfile.find()
      .populate('userId', 'name email phone accountStatus createdAt')
      .populate('activeAssignmentId')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ volunteers });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch volunteers: ' + error.message });
  }
});

// ==========================================
// 20. GET /api/admin/volunteer-requests
// ==========================================
router.get('/volunteer-requests', async (req, res) => {
  try {
    const requests = await VolunteerRequest.find()
      .populate('donationId')
      .populate('recipientId', 'name email phone')
      .populate('assignedVolunteerId', 'name email phone')
      .populate('claimId')
      .sort({ requestedAt: -1 })
      .lean();

    return res.status(200).json({ requests });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch volunteer requests: ' + error.message });
  }
});

module.exports = router;
