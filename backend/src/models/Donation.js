const mongoose = require('mongoose');

const DonationSchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    foodName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: ['Cooked Meals', 'Raw Groceries', 'Packaged Food', 'Bakery Items', 'Fruits & Vegetables', 'Dairy', 'Beverages', 'Other'],
    },
    description: {
      type: String,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unit: {
      type: String,
      required: true,
      enum: ['kg', 'liters', 'servings', 'boxes', 'packets', 'items'],
    },
    preparationDateTime: {
      type: Date,
      required: true,
    },
    bestBeforeDateTime: {
      type: Date,
      required: true,
    },
    availableUntilDateTime: {
      type: Date,
      required: true,
    },
    pickupDateTime: {
      type: Date,
      required: true,
    },
    pickupAddress: {
      street: String,
      city: String,
      state: String,
      postalCode: String,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        default: [0, 0],
      },
    },
    foodImageUrl: {
      type: String,
      default: null,
    },
    ingredients: {
      type: [String],
      default: [],
    },
    allergens: {
      type: [String],
      default: [],
    },
    specialInstructions: {
      type: String,
      trim: true,
    },
    donorChecklist: [
      {
        item: { type: String, required: true },
        isMandatory: { type: Boolean, default: true },
      },
    ],
    status: {
      type: String,
      enum: [
        'AVAILABLE',
        'CLAIMED',
        'PICKUP_PENDING',
        'COLLECTED',
        'COMPLETED',
        'EXPIRED',
        'CANCELLED',
      ],
      default: 'AVAILABLE',
      required: true,
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

DonationSchema.index({ location: '2dsphere' });
DonationSchema.index({ status: 1, bestBeforeDateTime: 1 });

module.exports = mongoose.model('Donation', DonationSchema);
