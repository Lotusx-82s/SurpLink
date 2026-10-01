const mongoose = require('mongoose');

const ClaimSchema = new mongoose.Schema(
  {
    donationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['CLAIMED', 'PICKUP_PENDING', 'COLLECTED', 'CANCELLED'],
      default: 'CLAIMED',
      required: true,
    },
    representative: {
      fullName: { type: String, required: true },
      contactNumber: { type: String, required: true },
      governmentIdType: { type: String },
      governmentIdNumber: { type: String },
      vehicleNumber: { type: String },
    },
    expectedPickupTime: {
      type: Date,
      required: true,
    },
    qrSecurityToken: {
      type: String,
      required: true,
      unique: true,
    },
    notes: String,
  },
  { timestamps: true }
);

ClaimSchema.index({ donationId: 1, recipientId: 1 });

module.exports = mongoose.model('Claim', ClaimSchema);
