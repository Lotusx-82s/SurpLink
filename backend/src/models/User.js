const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name or organization name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    role: {
      type: String,
      enum: {
        values: ['DONOR', 'RECIPIENT', 'VOLUNTEER', 'ADMIN'],
        message: '{VALUE} is not a supported role. Valid roles are DONOR, RECIPIENT, VOLUNTEER, ADMIN',
      },
      required: [true, 'User role is required'],
    },
    donorType: {
      type: String,
      enum: ['CERTIFIED_ORGANIZATION', 'INDIVIDUAL', null],
      default: null,
    },
    recipientType: {
      type: String,
      enum: [
        'NGO',
        'Orphanage',
        'Old Age Home',
        'Government Hospital',
        'Private Hospital',
        'School',
        'Government School',
        'Shelter Home',
        'Community Center',
        'Food Relief Organization',
        'Charitable Trust',
        'Other',
        null,
      ],
      default: null,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    accountStatus: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION'],
      default: 'ACTIVE',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    aadhaarVerified: {
      type: Boolean,
      default: false,
    },
    aadhaarVerificationReference: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Virtual for backward-compatibility with isEmailVerified
UserSchema.virtual('isEmailVerified').get(function () {
  return this.emailVerified;
});

// Relationships: User -> Profiles
UserSchema.virtual('donorProfile', {
  ref: 'DonorProfile',
  localField: '_id',
  foreignField: 'userId',
  justOne: true,
});

UserSchema.virtual('recipientProfile', {
  ref: 'RecipientProfile',
  localField: '_id',
  foreignField: 'userId',
  justOne: true,
});

UserSchema.virtual('volunteerProfile', {
  ref: 'VolunteerProfile',
  localField: '_id',
  foreignField: 'userId',
  justOne: true,
});

// Indexes for query optimization
UserSchema.index({ role: 1, createdAt: -1 });
UserSchema.index({ role: 1, accountStatus: 1 });
UserSchema.index({ donorType: 1 }, { sparse: true });
UserSchema.index({ recipientType: 1 }, { sparse: true });
UserSchema.index({ createdAt: -1 });

UserSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.passwordHash;
    return ret;
  },
});
UserSchema.set('toObject', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.passwordHash;
    return ret;
  },
});

module.exports = mongoose.model('User', UserSchema);
