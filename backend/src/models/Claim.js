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
    qrStatus: {
      type: String,
      enum: ['ACTIVE', 'USED', 'EXPIRED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    qrUsedAt: {
      type: Date,
      default: null,
    },
    qrUsedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    qrVerificationReference: {
      type: String,
      default: null,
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

// Relationships: Claim -> Donation / Users / Checklist / Collection
ClaimSchema.virtual('donation', {
  ref: 'Donation',
  localField: 'donationId',
  foreignField: '_id',
  justOne: true,
});

ClaimSchema.virtual('recipient', {
  ref: 'User',
  localField: 'recipientId',
  foreignField: '_id',
  justOne: true,
});

ClaimSchema.virtual('donor', {
  ref: 'User',
  localField: 'donorId',
  foreignField: '_id',
  justOne: true,
});

ClaimSchema.virtual('checklist', {
  ref: 'Checklist',
  localField: '_id',
  foreignField: 'claimId',
  justOne: true,
});

ClaimSchema.virtual('collectionRecord', {
  ref: 'CollectionRecord',
  localField: '_id',
  foreignField: 'claimId',
  justOne: true,
});

// Partial unique index preventing duplicate active claims on the same donation
ClaimSchema.index(
  { donationId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['CLAIMED', 'PICKUP_PENDING', 'COLLECTED'] } },
  }
);

ClaimSchema.index({ recipientId: 1, status: 1, claimedAt: -1 });
ClaimSchema.index({ donorId: 1, status: 1, claimedAt: -1 });
ClaimSchema.index({ volunteerId: 1, status: 1 }, { sparse: true });
ClaimSchema.index({ donationId: 1, recipientId: 1 });
ClaimSchema.index({ claimedAt: -1 });
ClaimSchema.index({ status: 1, claimedAt: -1 });
ClaimSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Claim', ClaimSchema);
