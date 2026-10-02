const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        // Donor event types
        'DONATION_POSTED',
        'DONATION_CLAIMED',
        'RECIPIENT_CLAIM_UPDATE',
        'PICKUP_PENDING',
        'COLLECTION_CONFIRMED',
        'DONATION_COMPLETED',
        'DONATION_EXPIRING',
        'DONATION_EXPIRED',
        // Recipient event types
        'SUITABLE_FOOD_AVAILABLE',
        'CLAIM_SUCCESSFUL',
        'CLAIM_STATUS_UPDATE',
        'PICKUP_REMINDER',
        'DONATION_CANCELLED',
        // Identity & Administrative event types
        'VERIFICATION_STATUS',
        'ADMIN_ALERT',
        // Optional Volunteer System event types
        'VOLUNTEER_REQUEST_AVAILABLE',
        'VOLUNTEER_ASSIGNED',
        'VOLUNTEER_PICKUP_PENDING',
        'VOLUNTEER_COLLECTION_COMPLETED',
        'VOLUNTEER_REQUEST_CANCELLED',
        'NO_VOLUNTEER_AVAILABLE',
        // Backward-compatibility aliases
        'NEW_MATCHING_FOOD',
        'FOOD_CLAIMED',
        'CLAIM_ACCEPTED',
        'CLAIM_CONFIRMED',
        'CLAIM_CANCELLED',
        'FOOD_EXPIRING',
      ],
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    relatedEntityType: {
      type: String,
      enum: ['DONATION', 'CLAIM', 'COLLECTION', 'USER', 'VERIFICATION', 'REPORT', 'SYSTEM', 'VOLUNTEER_REQUEST'],
      default: 'DONATION',
    },
    relatedEntityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true, // creates createdAt and updatedAt automatically
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Relationship: Notification -> User
NotificationSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

// Indexes for notification queries
NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', NotificationSchema);
