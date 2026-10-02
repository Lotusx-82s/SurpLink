const mongoose = require('mongoose');

const VolunteerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    address: {
      street: { type: String, default: '', trim: true },
      city: { type: String, default: '', trim: true },
      state: { type: String, default: '', trim: true },
      postalCode: { type: String, default: '', trim: true },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [72.8777, 19.076], // Default [longitude, latitude]
        validate: {
          validator: function (val) {
            if (!val || val.length === 0) return true;
            return (
              val.length === 2 &&
              typeof val[0] === 'number' &&
              typeof val[1] === 'number' &&
              val[0] >= -180 &&
              val[0] <= 180 &&
              val[1] >= -90 &&
              val[1] <= 90
            );
          },
          message: 'Coordinates must be valid [longitude, latitude] array.',
        },
      },
    },
    serviceRadius: {
      type: Number,
      default: 15, // km
      min: [1, 'Service radius must be at least 1 km'],
      max: [100, 'Service radius cannot exceed 100 km'],
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'BUSY', 'OFFLINE', 'SUSPENDED'],
      default: 'AVAILABLE',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['NOT_STARTED', 'PENDING', 'VERIFIED', 'REJECTED'],
      default: 'VERIFIED',
    },
    availableDays: {
      type: [String],
      default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    },
    availableTimeSlots: {
      type: [String],
      default: ['Morning', 'Afternoon', 'Evening'],
    },
    transportationCapability: {
      type: String,
      enum: ['TWO_WHEELER', 'FOUR_WHEELER', 'BICYCLE', 'WALKING', 'PUBLIC_TRANSIT', 'OTHER'],
      default: 'TWO_WHEELER',
    },
    completedAssignments: {
      type: Number,
      default: 0,
      min: 0,
    },
    activeAssignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VolunteerRequest',
      default: null,
    },
    emergencyContact: {
      name: { type: String, default: '', trim: true },
      phone: { type: String, default: '', trim: true },
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere index for location-based volunteer proximity matching
VolunteerProfileSchema.index({ location: '2dsphere' });
VolunteerProfileSchema.index({ status: 1, city: 1 });

module.exports = mongoose.model('VolunteerProfile', VolunteerProfileSchema);
