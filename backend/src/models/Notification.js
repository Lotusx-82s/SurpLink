const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: [
        'NEW_MATCHING_FOOD',
        'FOOD_CLAIMED',
        'CLAIM_ACCEPTED',
        'PICKUP_PENDING',
        'COLLECTION_CONFIRMED',
        'DONATION_COMPLETED',
        'FOOD_EXPIRING',
        'VERIFICATION_STATUS',
      ],
      required: true,
    },
    relatedEntityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', NotificationSchema);
