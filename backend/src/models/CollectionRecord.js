const mongoose = require('mongoose');

const CollectionRecordSchema = new mongoose.Schema(
  {
    donationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
      unique: true,
      index: true,
    },
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      required: true,
      unique: true,
      index: true,
    },
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    collectedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    verificationReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    qrSecurityToken: {
      type: String,
      required: true,
      index: true,
    },
    checklistAcknowledgement: {
      verified: { type: Boolean, default: true },
      verifiedAt: { type: Date, default: Date.now },
      verifiedBy: { type: String, default: '' },
      itemsCheckedCount: { type: Number, default: 0 },
      totalItemsCount: { type: Number, default: 0 },
      notes: { type: String, default: '' },
    },
    representative: {
      representativeName: { type: String, trim: true },
      representativeContact: { type: String, trim: true },
      vehicleNumber: { type: String, trim: true },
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
    collectionMode: {
      type: String,
      enum: ['RECIPIENT_REPRESENTATIVE', 'FOODLINK_VOLUNTEER'],
      default: 'RECIPIENT_REPRESENTATIVE',
      index: true,
    },
    volunteerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    volunteerRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VolunteerRequest',
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Backward compatibility virtuals for representative
CollectionRecordSchema.virtual('representative.fullName').get(function () {
  return this.representative?.representativeName || '';
});
CollectionRecordSchema.virtual('representative.contactNumber').get(function () {
  return this.representative?.representativeContact || '';
});

// Backward compatibility for checklistVerified boolean
CollectionRecordSchema.virtual('checklistVerified').get(function () {
  return this.checklistAcknowledgement?.verified !== false;
});

// Performance indexes for aggregation pipelines
CollectionRecordSchema.index({ collectedAt: -1 });
CollectionRecordSchema.index({ collectedAt: 1, quantityCollected: 1 });
CollectionRecordSchema.index({ recipientId: 1, collectedAt: -1 });
CollectionRecordSchema.index({ donorId: 1, collectedAt: -1 });

module.exports = mongoose.model('CollectionRecord', CollectionRecordSchema);
