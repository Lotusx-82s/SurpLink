const mongoose = require('mongoose');

const RecipientProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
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
    },
    registrationNumber: {
      type: String,
      trim: true,
    },
    contactPersonName: {
      type: String,
      required: true,
      trim: true,
    },
    contactPersonRole: {
      type: String,
      trim: true,
    },
    estimatedCapacity: {
      type: Number,
      default: 0,
    },
    address: {
      street: String,
      city: String,
      state: String,
      postalCode: String,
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
      },
    },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED'],
      default: 'PENDING',
    },
  },
  { timestamps: true }
);

RecipientProfileSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('RecipientProfile', RecipientProfileSchema);
