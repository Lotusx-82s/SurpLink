const mongoose = require('mongoose');

const AadhaarSessionSchema = new mongoose.Schema(
  {
    referenceId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    consentGiven: {
      type: Boolean,
      required: true,
      default: false,
    },
    // One-way cryptographic hash of Aadhaar number - raw Aadhaar is NEVER stored
    hashedAadhaar: {
      type: String,
      required: true,
      index: true,
    },
    // Only last 4 digits for minimal masked display (e.g. •••• •••• 1234)
    last4: {
      type: String,
      required: true,
      maxlength: 4,
    },
    // Masked mobile returned by the authorized provider (e.g. XXXXXXX123)
    maskedMobile: {
      type: String,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
    lastResentAt: {
      type: Date,
      default: Date.now,
    },
    // Single-use guarantee: once linked to a completed registration, cannot be reused
    consumed: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // TTL index auto-deletes expired sessions
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AadhaarSession', AadhaarSessionSchema);
