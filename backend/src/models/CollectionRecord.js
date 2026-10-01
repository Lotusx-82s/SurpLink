const mongoose = require('mongoose');

const CollectionRecordSchema = new mongoose.Schema(
  {
    donationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
      unique: true,
    },
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      required: true,
    },
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    qrSecurityToken: {
      type: String,
      required: true,
    },
    collectedAt: {
      type: Date,
      default: Date.now,
    },
    representative: {
      fullName: String,
      contactNumber: String,
    },
    checklistVerified: {
      type: Boolean,
      default: true,
    },
    quantityCollected: {
      type: Number,
      required: true,
    },
    unit: {
      type: String,
      required: true,
    },
    beneficiariesServedEstimate: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CollectionRecord', CollectionRecordSchema);
