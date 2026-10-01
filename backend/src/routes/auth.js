const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');

const User = require('../models/User');
const DonorProfile = require('../models/DonorProfile');
const RecipientProfile = require('../models/RecipientProfile');
const Otp = require('../models/Otp');
const { sendOtpEmail } = require('../services/emailService');
const { requireAuth } = require('../middleware/auth');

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

    const emailRegex = /^\S+@\S+\.\S+$/;
    const normalizedEmail = email.toLowerCase().trim();
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email format.' });
    }

    // Check if account already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email address is already registered.' });
    }

    // Check resend cooldown (60 seconds)
    const existingOtp = await Otp.findOne({ email: normalizedEmail });
    if (existingOtp) {
      const now = new Date();
      const secondsSinceLastResend = (now - new Date(existingOtp.lastResentAt)) / 1000;
      if (secondsSinceLastResend < 60) {
        const remaining = Math.ceil(60 - secondsSinceLastResend);
        return res.status(429).json({
          message: `Please wait ${remaining} second${remaining === 1 ? '' : 's'} before requesting a new code.`,
        });
      }
    }

    // Cryptographically secure 6-digit OTP
    const rawOtp = crypto.randomInt(100000, 999999).toString();
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(rawOtp, salt);

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    await Otp.findOneAndUpdate(
      { email: normalizedEmail },
      {
        otpHash,
        expiresAt,
        attempts: 0,
        lastResentAt: new Date(),
        isVerified: false,
      },
      { upsert: true, new: true }
    );

    // Send to real email
    await sendOtpEmail(normalizedEmail, rawOtp);

    // Never return the OTP in API response
    return res.status(200).json({
      success: true,
      message: 'Verification code sent to your email address.',
    });
  } catch (error) {
    console.error('Error in send-otp:', error);
    return res.status(500).json({ message: 'Failed to dispatch verification code.' });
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
    const record = await Otp.findOne({ email: normalizedEmail });

    if (!record) {
      return res.status(400).json({ message: 'No active verification request found. Please request a new code.' });
    }

    if (new Date() > record.expiresAt) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(400).json({ message: 'Verification code has expired. Please request a new code.' });
    }

    if (record.attempts >= record.maxAttempts) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(429).json({ message: 'Maximum attempts exceeded. This code has been invalidated. Please request a new code.' });
    }

    const isMatch = await bcrypt.compare(otp.toString().trim(), record.otpHash);
    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      const remainingAttempts = record.maxAttempts - record.attempts;
      return res.status(400).json({
        message: remainingAttempts > 0
          ? `Incorrect code. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`
          : 'Incorrect code. Maximum attempts reached. Please request a new code.',
      });
    }

    // Code matches
    record.isVerified = true;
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
// 3. POST /api/auth/register
// ==========================================
router.post('/register', async (req, res) => {
  try {
    const {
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
      // Recipient specific fields
      recipientType,
      contactPersonName,
      contactPersonRole,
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

    // Role validation: Only DONOR or RECIPIENT can register publicly
    if (!['DONOR', 'RECIPIENT'].includes(role)) {
      return res.status(400).json({ message: 'Registration must specify a valid role: DONOR or RECIPIENT.' });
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

    // Determine primary display name & validate donor/recipient data
    let primaryName = '';
    let validatedDonorType = null;
    let validatedRecipientType = null;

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
        primaryName = fullName.trim();
      }
    } else if (role === 'RECIPIENT') {
      if (!recipientType || !validRecipientTypes.includes(recipientType)) {
        return res.status(400).json({
          message: `Please select a valid recipient organization type from the allowed options.`,
        });
      }
      validatedRecipientType = recipientType;
      primaryName = (organizationName || 'Recipient Organization').trim();
      if (!primaryName) {
        return res.status(400).json({ message: 'Organization legal name is required.' });
      }
      if (!city || !city.trim() || !state || !state.trim()) {
        return res.status(400).json({ message: 'City and State are required for organization address.' });
      }
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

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
    });

    const coordinates = [
      parseFloat(longitude) || 0,
      parseFloat(latitude) || 0,
    ];

    // Create profile
    if (role === 'DONOR') {
      await DonorProfile.create({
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
        aadhaarVerified: false,
        verificationStatus: validatedDonorType === 'INDIVIDUAL' ? 'PENDING' : 'NOT_REQUIRED',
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
      await RecipientProfile.create({
        userId: newUser._id,
        organizationName: primaryName,
        recipientType: validatedRecipientType,
        registrationNumber: registrationNumber || '',
        contactPersonName: contactPersonName || fullName || 'Authorized Representative',
        contactPersonRole: contactPersonRole || '',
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
      email ||
      password ||
      passwordHash ||
      emailVerified !== undefined
    ) {
      return res.status(400).json({
        message: 'Security violation: User role, donor category, and primary authentication credentials cannot be modified via profile update.',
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

