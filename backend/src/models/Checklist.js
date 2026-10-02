const mongoose = require('mongoose');

const ChecklistSchema = new mongoose.Schema(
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
    items: [
      {
        item: { type: String, required: true },
        isMandatory: { type: Boolean, default: true },
        verifiedByRepresentative: { type: Boolean, default: false },
        verificationNotes: String,
      },
    ],
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      representativeName: String,
      representativeContact: String,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Relationships: Checklist -> Donation / Claim
ChecklistSchema.virtual('donation', {
  ref: 'Donation',
  localField: 'donationId',
  foreignField: '_id',
  justOne: true,
});

ChecklistSchema.virtual('claim', {
  ref: 'Claim',
  localField: 'claimId',
  foreignField: '_id',
  justOne: true,
});

ChecklistSchema.index({ claimId: 1 });

module.exports = mongoose.model('Checklist', ChecklistSchema);
