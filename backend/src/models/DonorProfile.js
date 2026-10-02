const mongoose = require('mongoose');

const DonorProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      immutable: true, // Prevents reassigning user
    },
    donorCategory: {
      type: String,
      enum: ['CERTIFIED_ORGANIZATION', 'INDIVIDUAL'],
      required: true,
      immutable: true, // Cannot change category via arbitrary requests
    },

    // 1. Certified / Organization Donor Fields
    organizationName: {
      type: String,
      trim: true,
      default: '',
    },
    authorizedPersonName: {
      type: String,
      trim: true,
      default: '',
    },
    organizationType: {
      type: String,
      enum: [
        'Restaurant',
        'Hotel',
        'Bakery',
        'Caterer',
        'Hostel',
        'Food establishment',
        'Certified food organization',
        null,
      ],
      default: null,
    },
    registrationNumber: {
      type: String,
      trim: true,
      default: '',
    },
    supportingDocumentUrl: {
      type: String,
      trim: true,
      default: '',
    },
    operatingDetails: {
      operatingHours: { type: String, default: '' },
      preferredPickupTime: { type: String, default: '' },
      estimatedDailySurplus: { type: String, default: '' },
    },
    commonFoodCategories: {
      type: [String],
      default: [],
    },

    // 2. Individual Donor Fields
    fullName: {
      type: String,
      trim: true,
      default: '',
    },
    eventSourceType: {
      type: String,
      enum: [
        'Wedding/event organizer',
        'Birthday event',
        'Community event',
        'Personal/household donor',
        'Other individual food source',
        null,
      ],
      default: null,
    },
    basicFoodSourceInfo: {
      type: String,
      trim: true,
      default: '',
    },

    // Identity verification (Aadhaar / e-KYC compliance metadata for individuals)
    aadhaarVerified: {
      type: Boolean,
      default: false,
    },
    verificationStatus: {
      type: String,
      enum: ['NOT_REQUIRED', 'NOT_STARTED', 'PENDING', 'VERIFIED', 'FAILED', 'EXPIRED'],
      default: function () {
        return this.donorCategory === 'INDIVIDUAL' ? 'NOT_STARTED' : 'NOT_REQUIRED';
      },
    },
    verificationReference: {
      type: String,
      default: null,
    },
    aadhaarVerificationReference: {
      type: String,
      default: null,
    },
    verificationTimestamp: {
      type: Date,
      default: null,
    },

    // Shared Contact & Location
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      postalCode: { type: String, trim: true, default: '' },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0],
        validate: {
          validator: function (val) {
            if (!Array.isArray(val) || val.length !== 2) return false;
            const [lng, lat] = val;
            if (typeof lng !== 'number' || isNaN(lng) || lng < -180 || lng > 180) return false;
            if (typeof lat !== 'number' || isNaN(lat) || lat < -90 || lat > 90) return false;
            return true;
          },
          message: 'Coordinates must be valid [longitude, latitude] with longitude between -180 and 180, and latitude between -90 and 90.',
        },
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Relationship: DonorProfile -> User
DonorProfileSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

DonorProfileSchema.index({ location: '2dsphere' });
DonorProfileSchema.index({ donorCategory: 1 });
DonorProfileSchema.index({ organizationType: 1 });
DonorProfileSchema.index({ verificationStatus: 1 });
DonorProfileSchema.index({ createdAt: -1 });
DonorProfileSchema.index({ 'address.city': 1 });

module.exports = mongoose.model('DonorProfile', DonorProfileSchema);
