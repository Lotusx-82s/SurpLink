const mongoose = require('mongoose');

const ClaimSchema = new mongoose.Schema(
  {
    donationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['CLAIMED', 'PICKUP_PENDING', 'COLLECTED', 'CANCELLED', 'EXPIRED'],
      default: 'CLAIMED',
      required: true,
      index: true,
    },
    collectionMode: {
      type: String,
      enum: ['RECIPIENT_REPRESENTATIVE', 'FOODLINK_VOLUNTEER'],
      default: 'RECIPIENT_REPRESENTATIVE',
      index: true,
    },
    volunteerRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VolunteerRequest',
      default: null,
    },
    volunteerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    representative: {
      fullName: { type: String, required: true, trim: true },
      contactNumber: { type: String, required: true, trim: true },
      governmentIdType: { type: String, trim: true, default: '' },
      governmentIdNumber: { type: String, trim: true, default: '' },
      vehicleNumber: { type: String, trim: true, default: '' },
    },
    claimedAt: {
      type: Date,
      default: Date.now,
    },
    expectedPickupTime: {
      type: Date,
      required: true,
    },
    scheduledPickupTime: {
      type: Date,
      default: function () {
        return this.expectedPickupTime;
      },
    },
    qrSecurityToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual getters for specification compliance
ClaimSchema.virtual('representativeName').get(function () {
  return this.representative?.fullName || '';
});

ClaimSchema.virtual('representativeContact').get(function () {
  return this.representative?.contactNumber || '';
});

ClaimSchema.virtual('claimStatus')
  .get(function () {
    return this.status;
  })
  .set(function (val) {
    this.status = val;
  });

ClaimSchema.index({ donationId: 1, recipientId: 1 });
ClaimSchema.index({ claimedAt: -1 });
ClaimSchema.index({ status: 1, claimedAt: -1 });

module.exports = mongoose.model('Claim', ClaimSchema);
