const mongoose = require('mongoose');

const RecipientProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      immutable: true,
    },
    organizationName: {
      type: String,
      required: true,
      trim: true,
    },
    recipientType: {
      type: String,
      enum: [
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
      ],
      required: true,
      immutable: true,
    },
    customOrgType: {
      type: String,
      trim: true,
      default: '',
    },
    registrationNumber: {
      type: String,
      trim: true,
      default: '',
    },
    authorizedPersonName: {
      type: String,
      required: true,
      trim: true,
    },
    authorizedPersonRole: {
      type: String,
      trim: true,
      default: '',
    },

    // Beneficiary metrics & counts
    beneficiaryCount: {
      type: String,
      trim: true,
      default: '',
    },
    childrenCount: {
      type: String,
      trim: true,
      default: '',
    },
    residentCount: {
      type: String,
      trim: true,
      default: '',
    },
    studentCount: {
      type: String,
      trim: true,
      default: '',
    },
    capacityOccupancy: {
      type: String,
      trim: true,
      default: '',
    },
    typicalPeopleServed: {
      type: String,
      trim: true,
      default: '',
    },
    ageGroups: {
      type: String,
      trim: true,
      default: '',
    },
    gradeAgeRange: {
      type: String,
      trim: true,
      default: '',
    },

    // Logistics & Operations
    serviceArea: {
      type: String,
      trim: true,
      default: '',
    },
    receivingArea: {
      type: String,
      trim: true,
      default: '',
    },
    receivingTime: {
      type: String,
      trim: true,
      default: '',
    },
    receivingCapacity: {
      type: String,
      trim: true,
      default: '',
    },
    mealTimings: {
      type: String,
      trim: true,
      default: '',
    },

    // Requirements & Restrictions
    foodRequirements: {
      type: String,
      trim: true,
      default: '',
    },
    dietaryRestrictions: {
      type: String,
      trim: true,
      default: '',
    },
    supportingAuthorization: {
      type: String,
      trim: true,
      default: '',
    },
    activityEventDetails: {
      type: String,
      trim: true,
      default: '',
    },

    // Contact & Address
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
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED'],
      default: 'PENDING',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual backward compatibility
RecipientProfileSchema.virtual('contactPersonName').get(function () {
  return this.authorizedPersonName;
});
RecipientProfileSchema.virtual('contactPersonRole').get(function () {
  return this.authorizedPersonRole;
});

// Relationship: RecipientProfile -> User
RecipientProfileSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

RecipientProfileSchema.index({ location: '2dsphere' });
RecipientProfileSchema.index({ recipientType: 1 });
RecipientProfileSchema.index({ verificationStatus: 1 });
RecipientProfileSchema.index({ createdAt: -1 });
RecipientProfileSchema.index({ 'address.city': 1 });

module.exports = mongoose.model('RecipientProfile', RecipientProfileSchema);
