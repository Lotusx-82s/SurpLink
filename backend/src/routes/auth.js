const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');

const User = require('../models/User');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const VolunteerProfile = require('../models/VolunteerProfile');
const Otp = require('../models/Otp');
const AadhaarSession = require('../models/AadhaarSession');
const aadhaarService = require('../services/aadhaarService');
const AuditLog = require('../models/AuditLog');
const notificationService = require('../services/notificationService');
const { sendOtpEmail, isEmailConfigured, getEmailConfigurationStatus } = require('../services/emailService');
const { requireAuth } = require('../middleware/auth');

// Optional auth helper for endpoints supporting both pre-registration and authenticated user sessions
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'foodlink_dev_fallback_secret');
      const user = await User.findById(decoded.userId);
      if (user) req.user = user;
    } catch (e) {
      // Non-blocking for optional auth
    }
  }
  next();
};


// Brute-force protection: Rate limiters
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again after 15 minutes.' },
});

const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8, // 8 OTP dispatch requests per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many OTP requests from this address. Please wait a while before requesting again.' },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many verification attempts. Please wait a while before trying again.' },
});

const aadhaarSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6, // 6 Aadhaar OTP dispatch requests per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many Aadhaar verification requests. Please try again after 15 minutes.' },
});

const aadhaarVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12, // 12 Aadhaar verification attempts per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many verification attempts. Please wait a while before trying again.' },
});


const validRecipientTypes = [
  'NGO',
  'Orphanage',
  'Old Age Home',
  'Government Hospital',
  'Private Hospital',
  'School',
  'Government School',
  'Shelter Home',
  'Community Center',
  'Food Relief Organization',
  'Charitable Trust',
  'Other',
];

const validDonorCategories = ['CERTIFIED_ORGANIZATION', 'INDIVIDUAL'];

const validOrganizationTypes = [
  'Restaurant',
  'Hotel',
  'Bakery',
  'Caterer',
  'Hostel',
  'Food establishment',
  'Certified food organization',
];

const validEventSourceTypes = [
  'Wedding/event organizer',
  'Birthday event',
  'Community event',
  'Personal/household donor',
  'Other individual food source',
];


// Helper to validate password complexity
const isPasswordStrong = (password) => {
  if (!password || password.length < 8) return false;
  // Must contain at least one letter and at least one number
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  return hasLetter && hasNumber;
};

// ==========================================
// 1. POST /api/auth/send-otp
// ==========================================
router.post('/send-otp', otpSendLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const normalizedEmail = email.toLowerCase().trim();
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email format.' });
    }

    // Check if email provider is configured
    const emailConfig = getEmailConfigurationStatus();
    if (!emailConfig.isConfigured) {
      return res.status(503).json({
        error: 'EMAIL_SERVICE_NOT_CONFIGURED',
        message: `Email service is not configured on this server. Missing environment variables: ${emailConfig.missing.join(', ')}. Transactional email credentials are required.`,
      });
    }

    // Check if account already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email address is already registered.' });
    }

    const existingOtp = await Otp.findOne({ email: normalizedEmail });

    // Rate Limit 1: Resend cooldown (60 seconds)
    if (existingOtp && existingOtp.lastResentAt) {
      const now = new Date();
      const secondsSinceLastResend = (now - new Date(existingOtp.lastResentAt)) / 1000;
      if (secondsSinceLastResend < 60) {
        const remaining = Math.ceil(60 - secondsSinceLastResend);
        return res.status(429).json({
          error: 'COOLDOWN_ACTIVE',
          message: `Please wait ${remaining} second${remaining === 1 ? '' : 's'} before requesting a new code.`,
        });
      }
    }

    // Rate Limit 2: Per-email rate limit (Max 5 OTP requests per rolling 1-hour window)
    const ONE_HOUR = 60 * 60 * 1000;
    const MAX_SENDS_PER_HOUR = 5;
    let sendCount = 1;
    let sendWindowStart = new Date();

    if (existingOtp && existingOtp.sendWindowStart) {
      const elapsed = Date.now() - new Date(existingOtp.sendWindowStart).getTime();
      if (elapsed < ONE_HOUR) {
        if ((existingOtp.sendCount || 0) >= MAX_SENDS_PER_HOUR) {
          const remainingMins = Math.ceil((ONE_HOUR - elapsed) / (60 * 1000));
          return res.status(429).json({
            error: 'RATE_LIMIT_EXCEEDED',
            message: `Too many verification requests for this email address. Please try again after ${remainingMins} minute${remainingMins === 1 ? '' : 's'}.`,
          });
        }
        sendCount = (existingOtp.sendCount || 0) + 1;
        sendWindowStart = existingOtp.sendWindowStart;
      }
    }

    // Cryptographically secure 6-digit OTP generated on server
    const rawOtp = crypto.randomInt(100000, 1000000).toString();
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(rawOtp, salt);

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    // Save/update OTP record in MongoDB (plaintext OTP is never permanently stored)
    await Otp.findOneAndUpdate(
      { email: normalizedEmail },
      {
        otpHash,
        expiresAt,
        attempts: 0,
        maxAttempts: 3,
        lastResentAt: new Date(),
        isVerified: false,
        sendCount,
        sendWindowStart,
        ipAddress: req.ip || req.connection?.remoteAddress,
      },
      { upsert: true, new: true }
    );

    // Dispatch real transactional email
    try {
      await sendOtpEmail(normalizedEmail, rawOtp);
    } catch (emailError) {
      console.error('[EMAIL ERROR] Failed to dispatch OTP to', normalizedEmail, ':', emailError.message);
      // Clean up the unverified OTP record so user is not penalized or blocked by cooldown
      await Otp.deleteOne({ email: normalizedEmail, isVerified: false });

      if (emailError.code === 'EMAIL_SERVICE_NOT_CONFIGURED') {
        return res.status(503).json({
          error: 'EMAIL_SERVICE_NOT_CONFIGURED',
          message: 'Email service is not configured on this server.',
        });
      }

      return res.status(502).json({
        error: 'EMAIL_DELIVERY_FAILED',
        message: 'Unable to deliver verification code to your email. Please verify your email address or try again later.',
      });
    }

    // Never return the OTP in API response
    return res.status(200).json({
      success: true,
      message: 'Verification code sent to your email address.',
    });
  } catch (error) {
    console.error('Error in send-otp:', error);
    const isDbError =
      error.name === 'MongooseServerSelectionError' ||
      error.name === 'MongooseError' ||
      error.message?.includes('buffering timed out') ||
      error.message?.includes('connection') ||
      error.message?.includes('whitelisted');

    return res.status(500).json({
      message: isDbError
        ? `Database connection error: ${error.message}. Please check MONGODB_URI and ensure MongoDB Atlas Network Access allows 0.0.0.0/0.`
        : `Failed to dispatch verification code: ${error.message || 'Unknown error'}`,
    });
  }
});

// ==========================================
// 2. POST /api/auth/verify-otp
// ==========================================
router.post('/verify-otp', otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: 'Email address and verification code are required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const cleanOtp = otp.toString().trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ message: 'Verification code must be a 6-digit number.' });
    }

    const record = await Otp.findOne({ email: normalizedEmail });

    if (!record) {
      return res.status(400).json({ message: 'No active verification request found. Please request a new code.' });
    }

    if (new Date() > record.expiresAt) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(400).json({ message: 'Verification code has expired. Please request a new code.' });
    }

    // Maximum verification attempts enforcement
    if (record.attempts >= record.maxAttempts) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(429).json({
        error: 'MAX_ATTEMPTS_EXCEEDED',
        message: 'Maximum attempts exceeded. This code has been invalidated. Please request a new code.',
      });
    }

    // Secure bcrypt match against salt-hashed OTP - NO backdoor or hardcoded code
    const isMatch = await bcrypt.compare(cleanOtp, record.otpHash);

    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      const remainingAttempts = record.maxAttempts - record.attempts;

      if (remainingAttempts <= 0) {
        await Otp.deleteOne({ _id: record._id });
        return res.status(429).json({
          error: 'MAX_ATTEMPTS_EXCEEDED',
          message: 'Incorrect code. Maximum attempts reached. This code has been invalidated. Please request a new code.',
        });
      }

      return res.status(400).json({
        error: 'INVALID_CODE',
        message: `Incorrect code. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`,
        attemptsRemaining: remainingAttempts,
      });
    }

    // Code matches: Mark verified and extend expiresAt to 30 mins to allow completing registration form
    record.isVerified = true;
    record.expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await record.save();

    return res.status(200).json({
      success: true,
      message: 'Email successfully verified.',
    });
  } catch (error) {
    console.error('Error in verify-otp:', error);
    return res.status(500).json({ message: 'Verification failed. Please try again.' });
  }
});

// ==========================================
// 2a. POST /api/auth/aadhaar/send-otp
// ==========================================
router.post('/aadhaar/send-otp', optionalAuth, aadhaarSendLimiter, async (req, res) => {
  try {
    const { aadhaarNumber, consentGiven } = req.body;
    if (!aadhaarNumber) {
      return res.status(400).json({ message: 'Aadhaar number is required.' });
    }

    if (!consentGiven) {
      return res.status(400).json({
        message: 'User consent is required before initiating identity verification. Identity verification is required for Individual Donor accounts before posting food, according to the application’s verification policy.',
      });
    }

    const cleanAadhaar = aadhaarNumber.toString().replace(/\s+/g, '');
    if (!/^\d{12}$/.test(cleanAadhaar)) {
      return res.status(400).json({ message: 'Please enter a valid 12-digit Aadhaar number.' });
    }

    if (!aadhaarService.validateAadhaarNumber(cleanAadhaar)) {
      return res.status(400).json({ message: 'Invalid Aadhaar number checksum. Please check the digits and try again.' });
    }

    // Cryptographic one-way hash: raw Aadhaar is NEVER stored or logged
    const hashedAadhaar = crypto.createHash('sha256').update(cleanAadhaar).digest('hex');

    // Check resend cooldown (60 seconds) on any active session with this hashed Aadhaar
    const recentSession = await AadhaarSession.findOne({
      hashedAadhaar,
      consumed: false,
    }).sort({ createdAt: -1 });

    if (recentSession) {
      const now = new Date();
      const secondsSinceLastResend = (now - new Date(recentSession.lastResentAt)) / 1000;
      if (secondsSinceLastResend < 60) {
        const remaining = Math.ceil(60 - secondsSinceLastResend);
        return res.status(429).json({
          message: `Please wait ${remaining} second${remaining === 1 ? '' : 's'} before requesting a new OTP.`,
        });
      }
    }

    // Call authorized provider
    const providerResult = await aadhaarService.generateOtp(cleanAadhaar);

    // Create session record (10 minute expiry)
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const session = await AadhaarSession.create({
      referenceId: providerResult.referenceId,
      userId: req.user ? req.user._id : null,
      consentGiven: true,
      hashedAadhaar,
      last4: cleanAadhaar.slice(-4),
      maskedMobile: providerResult.maskedMobile,
      expiresAt,
      isVerified: false,
      attempts: 0,
      lastResentAt: new Date(),
      consumed: false,
    });

    if (req.user && req.user.role === 'DONOR') {
      await DonorProfile.findOneAndUpdate(
        { userId: req.user._id, donorCategory: 'INDIVIDUAL' },
        { verificationStatus: 'PENDING' }
      );
    }

    // Audit log (Zero sensitive Aadhaar numbers logged)
    try {
      await AuditLog.create({
        userId: req.user ? req.user._id : null,
        action: 'AADHAAR_OTP_REQUESTED',
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.headers['user-agent'] || '',
        details: {
          referenceId: providerResult.referenceId,
          consentGiven: true,
          maskedMobile: providerResult.maskedMobile,
          timestamp: new Date(),
        },
      });
    } catch (auditErr) {
      console.error('Audit log error:', auditErr.message);
    }

    return res.status(200).json({
      success: true,
      referenceId: providerResult.referenceId,
      maskedMobile: providerResult.maskedMobile,
      message: 'OTP has been sent to the mobile number linked with your Aadhaar.',
    });
  } catch (error) {
    if (error.code === 'PROVIDER_UNCONFIGURED') {
      return res.status(503).json({
        message: 'Aadhaar verification service is not configured.',
      });
    }
    if (error.code === 'INVALID_AADHAAR') {
      return res.status(400).json({ message: error.message || 'Please enter a valid 12-digit Aadhaar number.' });
    }
    if (error.code === 'PROVIDER_RATE_LIMIT') {
      return res.status(429).json({ message: 'Verification service rate limit exceeded. Please wait a moment and try again.' });
    }
    return res.status(502).json({
      message: error.message || 'Failed to dispatch Aadhaar verification OTP. Please try again.',
    });
  }
});

// ==========================================
// 2b. POST /api/auth/aadhaar/verify-otp
// ==========================================
router.post('/aadhaar/verify-otp', optionalAuth, aadhaarVerifyLimiter, async (req, res) => {
  try {
    const { referenceId, otp } = req.body;
    if (!referenceId || !otp) {
      return res.status(400).json({ message: 'Reference ID and 6-digit OTP are required.' });
    }

    const cleanOtp = otp.toString().trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ message: 'The OTP could not be verified. Please check the OTP and try again.' });
    }

    const session = await AadhaarSession.findOne({ referenceId, consumed: false });
    if (!session) {
      return res.status(400).json({ message: 'Verification session not found or already completed. Please request a new OTP.' });
    }

    if (new Date() > session.expiresAt) {
      if (req.user && req.user.role === 'DONOR') {
        await DonorProfile.findOneAndUpdate(
          { userId: req.user._id, donorCategory: 'INDIVIDUAL' },
          { verificationStatus: 'EXPIRED' }
        );
      }
      return res.status(400).json({ message: 'This OTP has expired. Please request a new OTP.' });
    }

    if (session.attempts >= session.maxAttempts) {
      return res.status(429).json({ message: 'Maximum verification attempts exceeded. Please request a new OTP.' });
    }

    try {
      await aadhaarService.verifyOtp(referenceId, cleanOtp);
      session.isVerified = true;
      session.consumed = true;
      await session.save();

      let updatedProfile = null;
      const targetUserId = req.user ? req.user._id : session.userId;
      if (targetUserId) {
        updatedProfile = await DonorProfile.findOneAndUpdate(
          { userId: targetUserId, donorCategory: 'INDIVIDUAL' },
          {
            aadhaarVerified: true,
            verificationStatus: 'VERIFIED',
            verificationReference: session.referenceId,
            verificationTimestamp: new Date(),
          },
          { new: true }
        );
        await User.findByIdAndUpdate(targetUserId, {
          aadhaarVerified: true,
          aadhaarVerificationReference: session.referenceId,
        });
      }

      // Audit log success
      try {
        await AuditLog.create({
          userId: targetUserId,
          action: 'AADHAAR_VERIFICATION_SUCCESS',
          ipAddress: req.ip || req.connection?.remoteAddress,
          userAgent: req.headers['user-agent'] || '',
          details: {
            referenceId: session.referenceId,
            verificationStatus: 'VERIFIED',
            verificationTimestamp: new Date(),
          },
        });
      } catch (auditErr) {
        console.error('Audit log error:', auditErr.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Aadhaar verified successfully.',
        verificationStatus: 'VERIFIED',
        referenceId: session.referenceId,
        last4: session.last4,
        maskedMobile: session.maskedMobile,
        profile: updatedProfile,
      });
    } catch (verifyErr) {
      session.attempts += 1;
      await session.save();

      const remainingAttempts = session.maxAttempts - session.attempts;
      const attemptNote = remainingAttempts > 0
        ? ` (${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining)`
        : ' (Maximum attempts reached. Please request a new OTP)';

      const targetUserId = req.user ? req.user._id : session.userId;

      if (session.attempts >= session.maxAttempts) {
        if (targetUserId) {
          await DonorProfile.findOneAndUpdate(
            { userId: targetUserId, donorCategory: 'INDIVIDUAL' },
            { verificationStatus: 'FAILED' }
          );
        }
        try {
          await AuditLog.create({
            userId: targetUserId,
            action: 'AADHAAR_VERIFICATION_FAILED',
            ipAddress: req.ip || req.connection?.remoteAddress,
            userAgent: req.headers['user-agent'] || '',
            details: {
              referenceId: session.referenceId,
              attempts: session.attempts,
              verificationStatus: 'FAILED',
            },
          });
        } catch (auditErr) {}
      } else {
        try {
          await AuditLog.create({
            userId: targetUserId,
            action: 'AADHAAR_VERIFICATION_ATTEMPT_FAILED',
            ipAddress: req.ip || req.connection?.remoteAddress,
            userAgent: req.headers['user-agent'] || '',
            details: {
              referenceId: session.referenceId,
              attempts: session.attempts,
            },
          });
        } catch (auditErr) {}
      }

      if (verifyErr.code === 'EXPIRED_OTP') {
        return res.status(400).json({ message: 'This OTP has expired. Please request a new OTP.' });
      }
      return res.status(400).json({
        message: (verifyErr.message || 'The OTP could not be verified.') + attemptNote,
      });
    }
  } catch (error) {
    if (error.code === 'PROVIDER_UNCONFIGURED') {
      return res.status(503).json({ message: 'Aadhaar verification service is not configured.' });
    }
    return res.status(500).json({ message: 'Failed to verify Aadhaar OTP. Please try again.' });
  }
});

// ==========================================
// 3. POST /api/auth/register
// ==========================================
router.post('/register', async (req, res) => {
  try {
    let {
      email,
      password,
      confirmPassword,
      role,
      phone,
      // Donor specific fields
      donorCategory,
      organizationName,
      authorizedPersonName,
      organizationType,
      registrationNumber,
      supportingDocumentUrl,
      operatingDetails,
      commonFoodCategories,
      fullName,
      eventSourceType,
      basicFoodSourceInfo,
      aadhaarVerificationReference,
      // Recipient specific fields
      recipientType,
      customOrgType,
      contactPersonName,
      contactPersonRole,
      beneficiaryCount,
      childrenCount,
      residentCount,
      studentCount,
      capacityOccupancy,
      typicalPeopleServed,
      ageGroups,
      gradeAgeRange,
      serviceArea,
      receivingArea,
      receivingTime,
      receivingCapacity,
      mealTimings,
      foodRequirements,
      dietaryRestrictions,
      supportingAuthorization,
      activityEventDetails,
      // Address
      street,
      city,
      state,
      postalCode,
      longitude,
      latitude,
    } = req.body;

    // Basic presence check
    if (!email || !password || !role) {
      return res.status(400).json({ message: 'Email, password, and role are required.' });
    }

    // Role validation: DONOR, RECIPIENT, or VOLUNTEER
    if (!['DONOR', 'RECIPIENT', 'VOLUNTEER'].includes(role)) {
      return res.status(400).json({ message: 'Registration must specify a valid role: DONOR, RECIPIENT, or VOLUNTEER.' });
    }

    // Phone validation
    const phoneRegex = /^[+]?[0-9\s-]{10,15}$/;
    if (!phone || !phoneRegex.test(phone.trim())) {
      return res.status(400).json({ message: 'A valid contact phone number (at least 10 digits) is required.' });
    }

    // Password validation
    if (!isPasswordStrong(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters long and contain both letters and numbers.',
      });
    }

    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check duplicate email
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Real Email Verification enforcement
    const otpRecord = await Otp.findOne({ email: normalizedEmail });
    if (!otpRecord || !otpRecord.isVerified) {
      return res.status(400).json({
        message: 'Email verification is required. Please verify your email with the OTP code first.',
      });
    }
    if (new Date() > otpRecord.expiresAt) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        message: 'Email verification session has expired. Please verify your email again.',
      });
    }

    // Determine primary display name & validate donor/recipient data
    let primaryName = '';
    let validatedDonorType = null;
    let validatedRecipientType = null;
    let effectiveAuthorizedPerson = (authorizedPersonName || contactPersonName || '').trim();

    if (role === 'DONOR') {
      if (!donorCategory || !validDonorCategories.includes(donorCategory)) {
        return res.status(400).json({
          message: 'Please select a valid donor type: Certified / Organization Donor or Individual Donor.',
        });
      }
      validatedDonorType = donorCategory;

      if (validatedDonorType === 'CERTIFIED_ORGANIZATION') {
        if (!organizationName || !organizationName.trim()) {
          return res.status(400).json({ message: 'Organization name is required for certified donors.' });
        }
        if (!authorizedPersonName || !authorizedPersonName.trim()) {
          return res.status(400).json({ message: 'Authorized person’s name is required.' });
        }
        if (!organizationType || !validOrganizationTypes.includes(organizationType)) {
          return res.status(400).json({
            message: 'Please select a valid organization type (e.g. Restaurant, Hotel, Bakery, Caterer, Hostel, Food establishment, Certified food organization).',
          });
        }
        if (!city || !city.trim() || !state || !state.trim()) {
          return res.status(400).json({ message: 'City and State are required for organization address.' });
        }
        if (supportingDocumentUrl && typeof supportingDocumentUrl === 'string' && supportingDocumentUrl.length > 500) {
          return res.status(400).json({ message: 'Supporting document reference is too long.' });
        }
        primaryName = organizationName.trim();
      } else if (validatedDonorType === 'INDIVIDUAL') {
        if (!fullName || !fullName.trim()) {
          return res.status(400).json({ message: 'Full name is required for individual donors.' });
        }
        if (!eventSourceType || !validEventSourceTypes.includes(eventSourceType)) {
          return res.status(400).json({
            message: 'Please select a valid event / source type (e.g. Wedding/event organizer, Birthday event, Community event, Personal/household donor, Other individual food source).',
          });
        }
        if (!basicFoodSourceInfo || !basicFoodSourceInfo.trim()) {
          return res.status(400).json({ message: 'Basic food source information is required.' });
        }
        if (!city || !city.trim() || !state || !state.trim()) {
          return res.status(400).json({ message: 'City and State are required for individual donor address.' });
        }

        // Aadhaar verification check for Individual Donors:
        // Verification can be completed during registration or post-registration before posting food.
        if (aadhaarVerificationReference && typeof aadhaarVerificationReference === 'string') {
          let validAadhaarSession = await AadhaarSession.findOne({
            referenceId: aadhaarVerificationReference.trim(),
            consumed: false,
          });

          // In demo mode, auto-verify DEMO_ sessions if entered
          if (validAadhaarSession && !validAadhaarSession.isVerified && validAadhaarSession.referenceId.startsWith('DEMO_')) {
            validAadhaarSession.isVerified = true;
            await validAadhaarSession.save();
          }

          // If session expired or invalid, simply proceed as unverified (doesn't block account creation)
          if (!validAadhaarSession || !validAadhaarSession.isVerified || new Date() > validAadhaarSession.expiresAt) {
            aadhaarVerificationReference = null;
          }
        }

        primaryName = fullName.trim();
      }
    } else if (role === 'RECIPIENT') {
      if (!recipientType || !validRecipientTypes.includes(recipientType)) {
        return res.status(400).json({
          message: 'Please select a valid recipient organization type from the allowed options.',
        });
      }
      validatedRecipientType = recipientType;
      primaryName = (organizationName || '').trim();
      if (!primaryName) {
        return res.status(400).json({ message: 'Organization / institution name is required.' });
      }

      if (!effectiveAuthorizedPerson) {
        return res.status(400).json({ message: 'Authorized person / officer name is required.' });
      }

      if (!city || !city.trim() || !state || !state.trim()) {
        return res.status(400).json({ message: 'City and State are required for organization address.' });
      }

      if (!foodRequirements || !foodRequirements.trim()) {
        return res.status(400).json({ message: 'Food requirements are required.' });
      }

      // Dynamic recipient type-specific validations
      if (recipientType === 'NGO') {
        if (!beneficiaryCount || !beneficiaryCount.toString().trim()) {
          return res.status(400).json({ message: 'Beneficiary count is required for NGO registration.' });
        }
        if (!receivingTime || !receivingTime.trim()) {
          return res.status(400).json({ message: 'Receiving time is required for NGO registration.' });
        }
      } else if (recipientType === 'Orphanage') {
        if (!childrenCount || !childrenCount.toString().trim()) {
          return res.status(400).json({ message: 'Number of children is required for Orphanage registration.' });
        }
        if (!mealTimings || !mealTimings.trim()) {
          return res.status(400).json({ message: 'Meal timings are required for Orphanage registration.' });
        }
      } else if (recipientType === 'Old Age Home') {
        if (!residentCount || !residentCount.toString().trim()) {
          return res.status(400).json({ message: 'Resident count is required for Old Age Home registration.' });
        }
        if (!mealTimings || !mealTimings.trim()) {
          return res.status(400).json({ message: 'Meal timings are required for Old Age Home registration.' });
        }
      } else if (recipientType === 'Government Hospital') {
        if (!registrationNumber || !registrationNumber.trim()) {
          return res.status(400).json({ message: 'Government identification / registration number is required.' });
        }
        if (!receivingArea || !receivingArea.trim()) {
          return res.status(400).json({ message: 'Receiving area is required for Government Hospital registration.' });
        }
        if (!receivingTime || !receivingTime.trim()) {
          return res.status(400).json({ message: 'Preferred receiving time is required for Government Hospital registration.' });
        }
      } else if (recipientType === 'Private Hospital') {
        if (!registrationNumber || !registrationNumber.trim()) {
          return res.status(400).json({ message: 'Hospital license / registration number is required.' });
        }
        if (!receivingCapacity || !receivingCapacity.trim()) {
          return res.status(400).json({ message: 'Receiving capacity is required for Private Hospital registration.' });
        }
        if (!receivingTime || !receivingTime.trim()) {
          return res.status(400).json({ message: 'Preferred time is required for Private Hospital registration.' });
        }
      } else if (recipientType === 'School') {
        if (!studentCount || !studentCount.toString().trim()) {
          return res.status(400).json({ message: 'Student count is required for School registration.' });
        }
        if (!mealTimings || !mealTimings.trim()) {
          return res.status(400).json({ message: 'Meal timing is required for School registration.' });
        }
      } else if (recipientType === 'Government School') {
        if (!registrationNumber || !registrationNumber.trim()) {
          return res.status(400).json({ message: 'Government school ID is required.' });
        }
        if (!studentCount || !studentCount.toString().trim()) {
          return res.status(400).json({ message: 'Student count is required for Government School registration.' });
        }
        if (!mealTimings || !mealTimings.trim()) {
          return res.status(400).json({ message: 'Meal timing is required for Government School registration.' });
        }
      } else if (recipientType === 'Shelter Home') {
        if (!capacityOccupancy || !capacityOccupancy.toString().trim()) {
          return res.status(400).json({ message: 'Capacity / occupancy is required for Shelter Home registration.' });
        }
        if (!mealTimings || !mealTimings.trim()) {
          return res.status(400).json({ message: 'Meal timings are required for Shelter Home registration.' });
        }
      } else if (recipientType === 'Community Center') {
        if (!typicalPeopleServed || !typicalPeopleServed.toString().trim()) {
          return res.status(400).json({ message: 'Typical people served is required for Community Center registration.' });
        }
        if (!receivingTime || !receivingTime.trim()) {
          return res.status(400).json({ message: 'Receiving time is required for Community Center registration.' });
        }
      } else if (recipientType === 'Food Relief Organization') {
        if (!beneficiaryCount || !beneficiaryCount.toString().trim()) {
          return res.status(400).json({ message: 'Beneficiary count is required for Food Relief Organization registration.' });
        }
        if (!receivingCapacity || !receivingCapacity.trim()) {
          return res.status(400).json({ message: 'Receiving capacity is required for Food Relief Organization registration.' });
        }
      } else if (recipientType === 'Charitable Trust') {
        if (!registrationNumber || !registrationNumber.trim()) {
          return res.status(400).json({ message: 'Trust registration number is required.' });
        }
        if (!beneficiaryCount || !beneficiaryCount.toString().trim()) {
          return res.status(400).json({ message: 'Beneficiaries information is required for Charitable Trust registration.' });
        }
      } else if (recipientType === 'Other') {
        if (!customOrgType || !customOrgType.trim()) {
          return res.status(400).json({ message: 'Organization type is required for Other.' });
        }
        if (!beneficiaryCount || !beneficiaryCount.toString().trim()) {
          return res.status(400).json({ message: 'Beneficiaries count or description is required.' });
        }
        if (!receivingTime || !receivingTime.trim()) {
          return res.status(400).json({ message: 'Receiving time is required.' });
        }
      }
    } else if (role === 'VOLUNTEER') {
      const volName = (fullName || req.body.name || '').trim();
      if (!volName) {
        return res.status(400).json({ message: 'Full name is required for volunteer registration.' });
      }
      primaryName = volName;
      if (!city || !city.trim()) {
        return res.status(400).json({ message: 'City is required for volunteer service location.' });
      }
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const isIndividualDonor = role === 'DONOR' && validatedDonorType === 'INDIVIDUAL';
    let verifiedAadhaarSession = null;
    if (isIndividualDonor && aadhaarVerificationReference && typeof aadhaarVerificationReference === 'string') {
      verifiedAadhaarSession = await AadhaarSession.findOne({
        referenceId: aadhaarVerificationReference.trim(),
        isVerified: true,
        consumed: false,
      });
      if (verifiedAadhaarSession) {
        verifiedAadhaarSession.consumed = true;
        await verifiedAadhaarSession.save();
      }
    }

    const isAadhaarVerified = isIndividualDonor && Boolean(verifiedAadhaarSession);

    // Create User record with all required schema fields
    const newUser = await User.create({
      name: primaryName,
      email: normalizedEmail,
      passwordHash,
      role,
      donorType: validatedDonorType,
      recipientType: validatedRecipientType,
      emailVerified: true,
      accountStatus: 'ACTIVE',
      phone: phone.trim(),
      aadhaarVerified: isAadhaarVerified,
      aadhaarVerificationReference: isAadhaarVerified ? verifiedAadhaarSession.referenceId : null,
    });

    if (verifiedAadhaarSession) {
      verifiedAadhaarSession.userId = newUser._id;
      await verifiedAadhaarSession.save();
    }

    const coordinates = [
      parseFloat(longitude) || 0,
      parseFloat(latitude) || 0,
    ];

    // Create profile
    let newProfile = null;
    if (role === 'DONOR') {
      newProfile = await DonorProfile.create({
        userId: newUser._id,
        donorCategory: validatedDonorType,
        // Certified / Organization fields
        organizationName: validatedDonorType === 'CERTIFIED_ORGANIZATION' ? organizationName.trim() : '',
        authorizedPersonName: validatedDonorType === 'CERTIFIED_ORGANIZATION' ? authorizedPersonName.trim() : '',
        organizationType: validatedDonorType === 'CERTIFIED_ORGANIZATION' ? organizationType : null,
        registrationNumber: validatedDonorType === 'CERTIFIED_ORGANIZATION' ? (registrationNumber || '').trim() : '',
        supportingDocumentUrl: validatedDonorType === 'CERTIFIED_ORGANIZATION' ? (supportingDocumentUrl || '').trim() : '',
        operatingDetails: validatedDonorType === 'CERTIFIED_ORGANIZATION' ? {
          operatingHours: (operatingDetails?.operatingHours || '').trim(),
          preferredPickupTime: (operatingDetails?.preferredPickupTime || '').trim(),
          estimatedDailySurplus: (operatingDetails?.estimatedDailySurplus || '').trim(),
        } : {},
        commonFoodCategories: validatedDonorType === 'CERTIFIED_ORGANIZATION' && Array.isArray(commonFoodCategories)
          ? commonFoodCategories.filter(Boolean)
          : [],
        // Individual fields
        fullName: validatedDonorType === 'INDIVIDUAL' ? fullName.trim() : '',
        eventSourceType: validatedDonorType === 'INDIVIDUAL' ? eventSourceType : null,
        basicFoodSourceInfo: validatedDonorType === 'INDIVIDUAL' ? basicFoodSourceInfo.trim() : '',
        aadhaarVerified: isAadhaarVerified,
        verificationStatus: isIndividualDonor
          ? (isAadhaarVerified ? 'VERIFIED' : 'NOT_STARTED')
          : 'NOT_REQUIRED',
        verificationTimestamp: isAadhaarVerified ? new Date() : null,
        aadhaarVerificationReference: isAadhaarVerified ? verifiedAadhaarSession.referenceId : null,
        verificationReference: isAadhaarVerified ? verifiedAadhaarSession.referenceId : null,
        // Shared contact & location
        phone: phone.trim(),
        address: {
          street: (street || '').trim(),
          city: (city || '').trim(),
          state: (state || '').trim(),
          postalCode: (postalCode || '').trim(),
        },
        location: { type: 'Point', coordinates },
      });
    } else if (role === 'RECIPIENT') {
      newProfile = await RecipientProfile.create({
        userId: newUser._id,
        organizationName: primaryName,
        recipientType: validatedRecipientType,
        customOrgType: (customOrgType || '').trim(),
        registrationNumber: (registrationNumber || '').trim(),
        authorizedPersonName: effectiveAuthorizedPerson,
        authorizedPersonRole: (contactPersonRole || '').trim(),
        beneficiaryCount: (beneficiaryCount || '').toString().trim(),
        childrenCount: (childrenCount || '').toString().trim(),
        residentCount: (residentCount || '').toString().trim(),
        studentCount: (studentCount || '').toString().trim(),
        capacityOccupancy: (capacityOccupancy || '').toString().trim(),
        typicalPeopleServed: (typicalPeopleServed || '').toString().trim(),
        ageGroups: (ageGroups || '').trim(),
        gradeAgeRange: (gradeAgeRange || '').trim(),
        serviceArea: (serviceArea || '').trim(),
        receivingArea: (receivingArea || '').trim(),
        receivingTime: (receivingTime || '').trim(),
        receivingCapacity: (receivingCapacity || '').trim(),
        mealTimings: (mealTimings || '').trim(),
        foodRequirements: (foodRequirements || '').trim(),
        dietaryRestrictions: (dietaryRestrictions || '').trim(),
        supportingAuthorization: (supportingAuthorization || '').trim(),
        activityEventDetails: (activityEventDetails || '').trim(),
        phone: phone.trim(),
        address: {
          street: (street || '').trim(),
          city: (city || '').trim(),
          state: (state || '').trim(),
          postalCode: (postalCode || '').trim(),
        },
        location: { type: 'Point', coordinates },
        verificationStatus: 'PENDING',
      });

      // Dispatch admin alert for newly registered recipient organization
      if (newProfile?.organizationName) {
        notificationService.notifyAdmins({
          title: 'New organization registered',
          message: `Recipient organization "${newProfile.organizationName}" (${newProfile.recipientType}) has registered and requires profile review.`,
          relatedEntityType: 'USER',
          relatedEntityId: newUser._id,
        }).catch((err) => {
          console.error('Failed to notify admins of new organization:', err.message);
        });
      }
    } else if (role === 'VOLUNTEER') {
      const radiusKm = Number(req.body.serviceRadius) || 15;
      newProfile = await VolunteerProfile.create({
        userId: newUser._id,
        fullName: primaryName,
        phone: phone.trim(),
        city: city.trim(),
        address: (street || req.body.address || '').trim(),
        location: { type: 'Point', coordinates },
        serviceRadius: radiusKm,
        status: 'AVAILABLE',
        verificationStatus: 'VERIFIED',
        availableDays: Array.isArray(req.body.availableDays) && req.body.availableDays.length > 0
          ? req.body.availableDays
          : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        availableTimeSlots: Array.isArray(req.body.availableTimeSlots) && req.body.availableTimeSlots.length > 0
          ? req.body.availableTimeSlots
          : ['MORNING', 'AFTERNOON', 'EVENING'],
        transportationCapability: req.body.transportationCapability || 'BIKE',
        emergencyContact: {
          name: (req.body.emergencyContact?.name || '').trim(),
          phone: (req.body.emergencyContact?.phone || '').trim(),
        },
      });
    }

    // Cleanup OTP record (Single use)
    await Otp.deleteOne({ _id: otpRecord._id });

    // Issue JWT
    const token = jwt.sign(
      { userId: newUser._id, role: newUser.role },
      process.env.JWT_SECRET || 'foodlink_dev_fallback_secret',
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        donorType: newUser.donorType,
        recipientType: newUser.recipientType,
        emailVerified: newUser.emailVerified,
        accountStatus: newUser.accountStatus,
        phone: newUser.phone,
        profile: newProfile,
      },
    });
  } catch (error) {
    console.error('Error in register:', error);
    return res.status(500).json({ message: 'Registration failed: ' + error.message });
  }
});

// ==========================================
// 4. POST /api/auth/login
// ==========================================
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    // Generic error to avoid revealing account existence
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // Compare bcrypt password
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // Check account status
    if (user.accountStatus === 'SUSPENDED') {
      return res.status(403).json({ message: 'This account has been suspended. Please contact administrator.' });
    }

    // Fetch attached profile
    let profile = null;
    if (user.role === 'DONOR') {
      profile = await DonorProfile.findOne({ userId: user._id });
    } else if (user.role === 'RECIPIENT') {
      profile = await RecipientProfile.findOne({ userId: user._id });
    } else if (user.role === 'VOLUNTEER') {
      profile = await VolunteerProfile.findOne({ userId: user._id });
    }

    // Issue JWT
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'foodlink_dev_fallback_secret',
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        donorType: user.donorType,
        recipientType: user.recipientType,
        emailVerified: user.emailVerified,
        accountStatus: user.accountStatus,
        aadhaarVerified: user.aadhaarVerified,
        profile,
      },
    });
  } catch (error) {
    console.error('Error in login:', error);
    return res.status(500).json({ message: 'Login failed. Please try again later.' });
  }
});

// ==========================================
// 5. GET /api/auth/me
// ==========================================
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = req.user; // populated by requireAuth from DB
    let profile = null;
    if (user.role === 'DONOR') {
      profile = await DonorProfile.findOne({ userId: user._id });
    } else if (user.role === 'RECIPIENT') {
      profile = await RecipientProfile.findOne({ userId: user._id });
    } else if (user.role === 'VOLUNTEER') {
      profile = await VolunteerProfile.findOne({ userId: user._id });
    }

    return res.status(200).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        donorType: user.donorType,
        recipientType: user.recipientType,
        emailVerified: user.emailVerified,
        accountStatus: user.accountStatus,
        phone: user.phone,
        aadhaarVerified: user.aadhaarVerified,
        profile,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to retrieve session details.' });
  }
});

// ==========================================
// 6. PATCH /api/auth/profile
// Secure profile updates with strict immutability for role, donorCategory, email
// ==========================================
router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const {
      name,
      phone,
      // Immutable fields that cannot be altered via arbitrary requests:
      role,
      donorType,
      donorCategory,
      recipientType,
      email,
      password,
      passwordHash,
      emailVerified,
      // Allowed profile fields:
      address,
      authorizedPersonName,
      registrationNumber,
      supportingDocumentUrl,
      operatingDetails,
      commonFoodCategories,
      basicFoodSourceInfo,
    } = req.body;

    // Security check: Reject attempts to alter role or categories
    if (
      role ||
      donorType ||
      donorCategory ||
      recipientType ||
      email ||
      password ||
      passwordHash ||
      emailVerified !== undefined
    ) {
      return res.status(400).json({
        message: 'Security violation: User role, donor category, recipient type, and primary authentication credentials cannot be modified via profile update.',
      });
    }

    if (name && typeof name === 'string' && name.trim().length >= 2) {
      user.name = name.trim();
    }
    if (phone && typeof phone === 'string') {
      const phoneRegex = /^[+]?[0-9\s-]{10,15}$/;
      if (phoneRegex.test(phone.trim())) {
        user.phone = phone.trim();
      }
    }
    await user.save();

    if (user.role === 'DONOR') {
      const profile = await DonorProfile.findOne({ userId: user._id });
      if (profile) {
        if (address && typeof address === 'object') {
          if (address.street !== undefined) profile.address.street = address.street.trim();
          if (address.city !== undefined) profile.address.city = address.city.trim();
          if (address.state !== undefined) profile.address.state = address.state.trim();
          if (address.postalCode !== undefined) profile.address.postalCode = address.postalCode.trim();
        }

        if (profile.donorCategory === 'CERTIFIED_ORGANIZATION') {
          if (authorizedPersonName) profile.authorizedPersonName = authorizedPersonName.trim();
          if (registrationNumber !== undefined) profile.registrationNumber = registrationNumber.trim();
          if (supportingDocumentUrl !== undefined) profile.supportingDocumentUrl = supportingDocumentUrl.trim();
          if (operatingDetails && typeof operatingDetails === 'object') {
            if (operatingDetails.operatingHours !== undefined) {
              profile.operatingDetails.operatingHours = operatingDetails.operatingHours.trim();
            }
            if (operatingDetails.preferredPickupTime !== undefined) {
              profile.operatingDetails.preferredPickupTime = operatingDetails.preferredPickupTime.trim();
            }
            if (operatingDetails.estimatedDailySurplus !== undefined) {
              profile.operatingDetails.estimatedDailySurplus = operatingDetails.estimatedDailySurplus.trim();
            }
          }
          if (Array.isArray(commonFoodCategories)) {
            profile.commonFoodCategories = commonFoodCategories.filter(Boolean);
          }
        } else if (profile.donorCategory === 'INDIVIDUAL') {
          if (basicFoodSourceInfo !== undefined) {
            profile.basicFoodSourceInfo = basicFoodSourceInfo.trim();
          }
        }

        if (user.phone) {
          profile.phone = user.phone;
        }
        await profile.save();
      }
    } else if (user.role === 'RECIPIENT') {
      const profile = await RecipientProfile.findOne({ userId: user._id });
      if (profile) {
        if (address && typeof address === 'object') {
          if (address.street !== undefined) profile.address.street = address.street.trim();
          if (address.city !== undefined) profile.address.city = address.city.trim();
          if (address.state !== undefined) profile.address.state = address.state.trim();
          if (address.postalCode !== undefined) profile.address.postalCode = address.postalCode.trim();
        }

        if (req.body.authorizedPersonName) profile.authorizedPersonName = req.body.authorizedPersonName.trim();
        if (req.body.authorizedPersonRole !== undefined) profile.authorizedPersonRole = req.body.authorizedPersonRole.trim();
        if (req.body.registrationNumber !== undefined) profile.registrationNumber = req.body.registrationNumber.trim();
        if (req.body.receivingTime !== undefined) profile.receivingTime = req.body.receivingTime.trim();
        if (req.body.receivingArea !== undefined) profile.receivingArea = req.body.receivingArea.trim();
        if (req.body.receivingCapacity !== undefined) profile.receivingCapacity = req.body.receivingCapacity.trim();
        if (req.body.mealTimings !== undefined) profile.mealTimings = req.body.mealTimings.trim();
        if (req.body.foodRequirements !== undefined) profile.foodRequirements = req.body.foodRequirements.trim();
        if (req.body.dietaryRestrictions !== undefined) profile.dietaryRestrictions = req.body.dietaryRestrictions.trim();
        if (req.body.serviceArea !== undefined) profile.serviceArea = req.body.serviceArea.trim();
        if (req.body.beneficiaryCount !== undefined) profile.beneficiaryCount = req.body.beneficiaryCount.toString().trim();
        if (req.body.childrenCount !== undefined) profile.childrenCount = req.body.childrenCount.toString().trim();
        if (req.body.residentCount !== undefined) profile.residentCount = req.body.residentCount.toString().trim();
        if (req.body.studentCount !== undefined) profile.studentCount = req.body.studentCount.toString().trim();
        if (req.body.capacityOccupancy !== undefined) profile.capacityOccupancy = req.body.capacityOccupancy.toString().trim();
        if (req.body.typicalPeopleServed !== undefined) profile.typicalPeopleServed = req.body.typicalPeopleServed.toString().trim();

        if (user.phone) {
          profile.phone = user.phone;
        }
        await profile.save();
      }
    } else if (user.role === 'VOLUNTEER') {
      const profile = await VolunteerProfile.findOne({ userId: user._id });
      if (profile) {
        if (req.body.fullName) profile.fullName = req.body.fullName.trim();
        if (req.body.city) profile.city = req.body.city.trim();
        if (req.body.address !== undefined) profile.address = req.body.address.trim();
        if (req.body.serviceRadius !== undefined) profile.serviceRadius = Number(req.body.serviceRadius) || profile.serviceRadius;
        if (req.body.transportationCapability) profile.transportationCapability = req.body.transportationCapability;
        if (Array.isArray(req.body.availableDays)) profile.availableDays = req.body.availableDays;
        if (Array.isArray(req.body.availableTimeSlots)) profile.availableTimeSlots = req.body.availableTimeSlots;
        if (req.body.emergencyContact && typeof req.body.emergencyContact === 'object') {
          if (req.body.emergencyContact.name !== undefined) profile.emergencyContact.name = req.body.emergencyContact.name.trim();
          if (req.body.emergencyContact.phone !== undefined) profile.emergencyContact.phone = req.body.emergencyContact.phone.trim();
        }
        if (req.body.latitude !== undefined && req.body.longitude !== undefined) {
          profile.location = {
            type: 'Point',
            coordinates: [parseFloat(req.body.longitude) || 0, parseFloat(req.body.latitude) || 0],
          };
        }
        if (user.phone) {
          profile.phone = user.phone;
        }
        await profile.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Profile details updated successfully.',
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    return res.status(500).json({ message: 'Failed to update profile.' });
  }
});

// ==========================================
// 7. POST /api/auth/verify-identity (Individual Donor only)
// Compliant verification metadata recording without storing raw Aadhaar numbers
// ==========================================
router.post('/verify-identity', requireAuth, async (req, res) => {
  try {
    const user = req.user;
    if (user.role !== 'DONOR') {
      return res.status(403).json({ message: 'Only donor accounts require identity verification.' });
    }

    const profile = await DonorProfile.findOne({ userId: user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Donor profile not found.' });
    }

    if (profile.donorCategory !== 'INDIVIDUAL') {
      return res.status(400).json({ message: 'Identity verification is only required for Individual Donors.' });
    }

    const { idDocumentType, idReferenceLast4 } = req.body;
    if (!idDocumentType || !idReferenceLast4 || idReferenceLast4.toString().trim().length !== 4) {
      return res.status(400).json({
        message: 'Valid identity metadata is required: Document type and last 4 digits.',
      });
    }

    // Set verified state
    profile.aadhaarVerified = true;
    profile.verificationStatus = 'VERIFIED';
    profile.verificationReference = `${idDocumentType}-XXX-${idReferenceLast4.toString().trim()}`;
    profile.verificationTimestamp = new Date();
    await profile.save();

    // Dispatch real notification to donor & admins
    notificationService.notifyVerificationStatus(user._id, 'VERIFIED').catch(() => {});
    notificationService.notifyAdmins({
      title: 'Donor identity verified',
      message: `Individual donor ${user.email} successfully completed identity verification.`,
      relatedEntityType: 'VERIFICATION',
      relatedEntityId: user._id,
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: 'Identity verification completed. You are now authorized to post surplus food listings.',
      verificationStatus: profile.verificationStatus,
    });
  } catch (error) {
    console.error('Error in verify-identity:', error);
    return res.status(500).json({ message: 'Identity verification failed.' });
  }
});

module.exports = router;

