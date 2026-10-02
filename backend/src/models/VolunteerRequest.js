const mongoose = require('mongoose');

const VolunteerRequestSchema = new mongoose.Schema(
  {
    donationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
      index: true,
    },
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      required: true,
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    reason: {
      type: String,
      enum: [
        'NO_REPRESENTATIVE_AVAILABLE',
        'EXISTING_VOLUNTEERS_UNAVAILABLE',
        'EMERGENCY_REQUIREMENT',
        'DISTANCE_ASSISTANCE',
        'OTHER',
      ],
      default: 'NO_REPRESENTATIVE_AVAILABLE',
      required: true,
    },
    customReason: {
      type: String,
      default: '',
      trim: true,
    },
    pickupLocation: {
      address: { type: String, default: '', trim: true },
      city: { type: String, default: '', trim: true },
      state: { type: String, default: '', trim: true },
      coordinates: {
        type: [Number],
        default: [72.8777, 19.076], // [longitude, latitude]
      },
    },
    pickupDate: {
      type: String,
      required: true,
    },
    pickupStartTime: {
      type: String,
      required: true,
    },
    pickupEndTime: {
      type: String,
      required: true,
    },
    pickupStartDateTime: {
      type: Date,
    },
    pickupEndDateTime: {
      type: Date,
    },
    additionalInstructions: {
      type: String,
      default: '',
      trim: true,
    },
    contactPerson: {
      type: String,
      default: '',
      trim: true,
    },
    contactNumber: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: [
        'REQUESTED',
        'SEARCHING',
        'NOTIFIED',
        'ACCEPTED',
        'PICKUP_PENDING',
        'COLLECTED',
        'COMPLETED',
        'CANCELLED',
        'EXPIRED',
        'NO_VOLUNTEER_AVAILABLE',
      ],
      default: 'REQUESTED',
      index: true,
    },
    eligibleVolunteers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    declinedVolunteers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    assignedVolunteerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

VolunteerRequestSchema.index({ status: 1, requestedAt: -1 });
VolunteerRequestSchema.index({ assignedVolunteerId: 1, status: 1 });

module.exports = mongoose.model('VolunteerRequest', VolunteerRequestSchema);
