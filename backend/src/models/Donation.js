const mongoose = require('mongoose');

const DonationSchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    foodName: {
      type: String,
      required: [true, 'Food name is required'],
      trim: true,
      minlength: [2, 'Food name must be at least 2 characters long'],
      maxlength: [120, 'Food name cannot exceed 120 characters'],
    },
    foodType: {
      type: String,
      required: [true, 'Food type (Veg or Non-veg) is required'],
      enum: {
        values: ['Veg', 'Non-veg'],
        message: '{VALUE} is not a valid food type. Must be Veg or Non-veg',
      },
      default: 'Veg',
    },
    category: {
      type: String,
      required: [true, 'Food category is required'],
      enum: {
        values: [
          'Cooked Meals',
          'Rice',
          'Roti/Bread',
          'Vegetables',
          'Fruits',
          'Snacks',
          'Bakery',
          'Packaged Food',
          'Beverages',
          'Other',
          // Backward compatibility for existing records
          'Raw Groceries',
          'Bakery Items',
          'Fruits & Vegetables',
          'Dairy',
        ],
        message: '{VALUE} is not a supported category',
      },
    },
    customCategory: {
      type: String,
      trim: true,
      default: '',
      maxlength: [60, 'Custom category cannot exceed 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0.1, 'Quantity must be greater than 0'],
    },
    unit: {
      type: String,
      required: [true, 'Unit of measurement is required'],
      enum: {
        values: ['kg', 'liters', 'servings', 'boxes', 'packets', 'items', 'meals', 'plates'],
        message: '{VALUE} is not a supported unit',
      },
    },
    preparationDateTime: {
      type: Date,
      required: [true, 'Preparation date & time is required'],
    },
    bestBeforeDateTime: {
      type: Date,
      required: [true, 'Best-before / use-by date & time is required'],
    },
    availableUntilDateTime: {
      type: Date,
      required: [true, 'Available until date & time is required'],
    },
    pickupDate: {
      type: String,
      required: [true, 'Pickup date is required'],
    },
    pickupStartTime: {
      type: String,
      required: [true, 'Pickup start time is required'],
    },
    pickupEndTime: {
      type: String,
      required: [true, 'Pickup end time is required'],
    },
    pickupDateTime: {
      type: Date,
      required: [true, 'Calculated pickup date & time is required'],
    },
    pickupAddress: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, required: true },
      state: { type: String, trim: true, required: true },
      postalCode: { type: String, trim: true, default: '' },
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
        validate: {
          validator: function (val) {
            if (!Array.isArray(val) || val.length !== 2) return false;
            const [lng, lat] = val;
            if (typeof lng !== 'number' || isNaN(lng) || lng < -180 || lng > 180) return false;
            if (typeof lat !== 'number' || isNaN(lat) || lat < -90 || lat > 90) return false;
            return true;
          },
          message: 'Coordinates must be valid [longitude, latitude] with longitude between -180 and 180, and latitude between -90 and 90.',
        },
      },
    },
    foodImageUrl: {
      type: String,
      default: null,
    },
    foodImagePublicId: {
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
      default: '',
      maxlength: [500, 'Special instructions cannot exceed 500 characters'],
    },
    donorChecklist: [
      {
        item: { type: String, required: true },
        confirmed: { type: Boolean, default: true },
        isMandatory: { type: Boolean, default: true },
      },
    ],
    status: {
      type: String,
      enum: {
        values: [
          'AVAILABLE',
          'CLAIMED',
          'PICKUP_PENDING',
          'COLLECTED',
          'COMPLETED',
          'EXPIRED',
          'CANCELLED',
        ],
        message: '{VALUE} is not a valid status',
      },
      default: 'AVAILABLE',
      required: true,
      index: true,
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
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Schema validation: prevent invalid dates
DonationSchema.pre('validate', function (next) {
  if (this.preparationDateTime && this.bestBeforeDateTime) {
    if (new Date(this.bestBeforeDateTime) <= new Date(this.preparationDateTime)) {
      this.invalidate('bestBeforeDateTime', 'Best-before date must be later than preparation date');
    }
  }
  if (this.availableUntilDateTime && this.bestBeforeDateTime) {
    if (new Date(this.availableUntilDateTime) > new Date(this.bestBeforeDateTime)) {
      this.invalidate('availableUntilDateTime', 'Available until date cannot exceed best-before date');
    }
  }
  next();
});

// Relationships: Donation -> User / Profiles / Claim / Collection
DonationSchema.virtual('donor', {
  ref: 'User',
  localField: 'donorId',
  foreignField: '_id',
  justOne: true,
});

DonationSchema.virtual('donorProfile', {
  ref: 'DonorProfile',
  localField: 'donorId',
  foreignField: 'userId',
  justOne: true,
});

DonationSchema.virtual('claimedByUser', {
  ref: 'User',
  localField: 'claimedBy',
  foreignField: '_id',
  justOne: true,
});

DonationSchema.virtual('claim', {
  ref: 'Claim',
  localField: '_id',
  foreignField: 'donationId',
  justOne: true,
});

DonationSchema.virtual('checklist', {
  ref: 'Checklist',
  localField: '_id',
  foreignField: 'donationId',
  justOne: true,
});

DonationSchema.virtual('collectionRecord', {
  ref: 'CollectionRecord',
  localField: '_id',
  foreignField: 'donationId',
  justOne: true,
});

// Query and geospatial optimization indexes
DonationSchema.index({ location: '2dsphere' });
DonationSchema.index({ status: 1, bestBeforeDateTime: 1 });
DonationSchema.index({ status: 1, availableUntilDateTime: 1 });
DonationSchema.index({ status: 1, bestBeforeDateTime: 1, availableUntilDateTime: 1 });
DonationSchema.index({ donorId: 1, status: 1 });
DonationSchema.index({ claimedBy: 1 }, { sparse: true });
DonationSchema.index({ createdAt: -1 });
DonationSchema.index({ status: 1, createdAt: -1 });
DonationSchema.index({ category: 1 });
DonationSchema.index({ 'pickupAddress.city': 1, status: 1 });

module.exports = mongoose.model('Donation', DonationSchema);
