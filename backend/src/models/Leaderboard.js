const mongoose = require('mongoose');

const LeaderboardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['DONOR', 'RECIPIENT'],
      required: true,
    },
    displayName: {
      type: String,
      required: true,
    },
    period: {
      type: String,
      enum: ['WEEKLY', 'MONTHLY', 'LIFETIME'],
      required: true,
    },
    periodKey: {
      type: String, // e.g. "2026-W40", "2026-09", "LIFETIME"
      required: true,
    },
    completedTransactionsCount: {
      type: Number,
      default: 0,
      min: [0, 'Completed transactions count cannot be negative'],
    },
    totalQuantityUnits: {
      type: Number,
      default: 0,
      min: [0, 'Total quantity units cannot be negative'],
    },
    rank: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Relationship: Leaderboard -> User
LeaderboardSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

LeaderboardSchema.index({ role: 1, period: 1, periodKey: 1, completedTransactionsCount: -1 });
LeaderboardSchema.index({ userId: 1, role: 1, period: 1, periodKey: 1 }, { unique: true });

module.exports = mongoose.model('Leaderboard', LeaderboardSchema);
