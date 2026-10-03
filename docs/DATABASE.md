# FOODLINK Database Architecture & Data Models

FOODLINK utilizes **MongoDB Atlas** running on a managed replica set cluster. All critical state transitions (such as claiming surplus food and finalizing QR collection) leverage MongoDB conditional queries and multi-document transactions to enforce ACID guarantees and prevent race conditions.

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o| DonorProfile : "has profile (Role: DONOR)"
    User ||--o| RecipientProfile : "has profile (Role: RECIPIENT)"
    User ||--o| VolunteerProfile : "has profile (Role: VOLUNTEER)"
    User ||--o{ Notification : "receives"

    DonorProfile ||--o{ Donation : "publishes"
    Donation ||--o| Claim : "claimed by"
    RecipientProfile ||--o{ Claim : "claims"

    Claim ||--o| VolunteerRequest : "may initiate (Optional)"
    VolunteerProfile ||--o{ VolunteerRequest : "accepts"

    Donation ||--o| CollectionRecord : "finalized into"
    Claim ||--o| CollectionRecord : "completed via"
    DonorProfile ||--o{ CollectionRecord : "originates from"
    RecipientProfile ||--o{ CollectionRecord : "delivered to"
    VolunteerProfile ||--o{ CollectionRecord : "transported by (Optional)"
```

### Core Relational Pipelines:
1. **Standard Direct Collection:**  
   `Donor` ➔ `Donation` ➔ `Claim` ➔ `CollectionRecord`
2. **Optional Volunteer Assisted Collection:**  
   `Recipient` ➔ `VolunteerRequest` ➔ `Volunteer` ➔ `CollectionRecord`
3. **QR Token Lifecycle:**  
   `Donation (status: AVAILABLE)` ➔ `Claim (generates dynamic QR)` ➔ `Physical Scan & Review` ➔ `CollectionRecord (status: USED)`

---

## 2. Model Specifications

### `User`
Primary identity and authentication entity.
* **Fields:**
  * `name` (String, required, trimmed)
  * `email` (String, required, unique, lowercase, indexed)
  * `password` (String, required, bcrypt hashed, `select: false`)
  * `role` (String, enum: `['DONOR', 'RECIPIENT', 'VOLUNTEER', 'ADMIN']`, indexed)
  * `phone` (String, optional)
  * `status` (String, enum: `['ACTIVE', 'PENDING', 'SUSPENDED']`, default: `'ACTIVE'`)
  * `isVerified` (Boolean, default: `false`)
  * `lastLogin` (Date)
  * `timestamps` (`createdAt`, `updatedAt`)

### `DonorProfile`
Extended details for organizations or individuals donating food.
* **Fields:**
  * `user` (ObjectId ➔ `User`, required, unique indexed)
  * `organizationName` (String, required)
  * `donorType` (String, enum: `['RESTAURANT', 'SUPERMARKET', 'CATERER', 'HOTEL', 'CORPORATE', 'INDIVIDUAL', 'OTHER']`)
  * `address` (Object: `street`, `city`, `state`, `pincode`)
  * `location` (GeoJSON Point: `type: "Point"`, `coordinates: [lng, lat]`, 2dsphere indexed)
  * `fssaiNumber` (String, optional license identifier)
  * `totalDonations` (Number, default: 0)

### `RecipientProfile`
Extended details for beneficiary organizations claiming food.
* **Fields:**
  * `user` (ObjectId ➔ `User`, required, unique indexed)
  * `organizationName` (String, required)
  * `recipientType` (String, enum: `['SHELTER', 'ORPHANAGE', 'COMMUNITY_KITCHEN', 'NGO', 'OTHER']`)
  * `verificationStatus` (String, enum: `['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED']`, default: `'UNVERIFIED'`)
  * `registrationNumber` (String, NGO DARPAN / 80G / 12A ID)
  * `estimatedDailyBeneficiaries` (Number)
  * `address` (Object)
  * `location` (GeoJSON Point: `[lng, lat]`, 2dsphere indexed)
  * `totalClaims` (Number, default: 0)

### `VolunteerProfile`
Profile for community drivers and delivery helpers.
* **Fields:**
  * `user` (ObjectId ➔ `User`, required, unique indexed)
  * `vehicleType` (String, enum: `['BIKE', 'CAR', 'VAN', 'FOOT', 'OTHER']`)
  * `isAvailable` (Boolean, default: `true`, indexed)
  * `serviceRadiusKm` (Number, default: 10)
  * `currentLocation` (GeoJSON Point)
  * `totalDeliveries` (Number, default: 0)

### `Donation`
The core surplus food listing entity.
* **Fields:**
  * `donor` (ObjectId ➔ `DonorProfile`, required, indexed)
  * `foodName` (String, required)
  * `category` (String, enum: `['Prepared Meals', 'Bakery', 'Produce', 'Dairy', 'Packaged Goods', 'Other']`, indexed)
  * `quantity` (String, required)
  * `foodType` (String, enum: `['Veg', 'Non-Veg', 'Vegan', 'Egg']`)
  * `storageRequirement` (String, enum: `['Keep Hot / Warm', 'Refrigerate', 'Frozen', 'Room Temperature']`)
  * `prepDateTime` (Date, required)
  * `bestBeforeDateTime` (Date, required)
  * `availableUntilDateTime` (Date, required, indexed)
  * `pickupDate` (String)
  * `pickupStartTime` (String)
  * `pickupEndTime` (String)
  * `pickupAddress` (String)
  * `pickupLocation` (GeoJSON Point: `[lng, lat]`, 2dsphere indexed)
  * `imageUrl` (String, Cloudinary HTTPS URL)
  * `cloudinaryPublicId` (String)
  * `safetyChecklist` (Array of Strings)
  * `status` (String, enum: `['AVAILABLE', 'CLAIMED', 'PICKUP_PENDING', 'COLLECTED', 'COMPLETED', 'EXPIRED', 'CANCELLED']`, default: `'AVAILABLE'`, indexed)
  * `claimedBy` (ObjectId ➔ `RecipientProfile`, optional)
  * `timestamps` (`createdAt`, `updatedAt`)

### `Claim`
Represents an accepted food donation request by a recipient organization.
* **Fields:**
  * `donation` (ObjectId ➔ `Donation`, required, indexed)
  * `recipient` (ObjectId ➔ `RecipientProfile`, required, indexed)
  * `status` (String, enum: `['PENDING', 'APPROVED', 'PICKUP_SCHEDULED', 'COLLECTED', 'CANCELLED', 'EXPIRED']`, default: `'APPROVED'`)
  * `collectionMethod` (String, enum: `['SELF', 'VOLUNTEER_REQUESTED']`, default: `'SELF'`)
  * `representativeName` (String)
  * `representativePhone` (String)
  * `pickupEstimatedTime` (Date)
  * `qrCode` (String, 64-char crypto hex token, unique indexed)
  * `qrStatus` (String, enum: `['ACTIVE', 'USED', 'EXPIRED', 'CANCELLED']`, default: `'ACTIVE'`, indexed)
  * `qrGeneratedAt` (Date)
  * `qrExpiresAt` (Date)
  * `qrUsedAt` (Date)

### `CollectionRecord`
The immutable audit and completion record created when food is collected.
* **Fields:**
  * `donation` (ObjectId ➔ `Donation`, required, unique indexed)
  * `claim` (ObjectId ➔ `Claim`, required)
  * `donor` (ObjectId ➔ `DonorProfile`, required)
  * `recipient` (ObjectId ➔ `RecipientProfile`, required)
  * `collectorType` (String, enum: `['RECIPIENT_REPRESENTATIVE', 'VOLUNTEER']`)
  * `collectorId` (ObjectId ➔ `User`)
  * `collectorName` (String)
  * `qrTokenUsed` (String)
  * `collectedAt` (Date, default: Date.now)
  * `beneficiariesServedEstimate` (Number)
  * `checklistAcknowledged` (Boolean, default: true)
  * `collectorNotes` (String)
  * `status` (String, enum: `['CONFIRMED', 'DISPUTED']`, default: `'CONFIRMED'`)

### `VolunteerRequest`
Optional task generated when a recipient requests transportation assistance.
* **Fields:**
  * `claim` (ObjectId ➔ `Claim`, required, unique indexed)
  * `recipient` (ObjectId ➔ `RecipientProfile`, required)
  * `donation` (ObjectId ➔ `Donation`, required)
  * `pickupAddress` (String)
  * `deliveryAddress` (String)
  * `pickupLocation` (GeoJSON Point)
  * `deliveryLocation` (GeoJSON Point)
  * `status` (String, enum: `['OPEN', 'ASSIGNED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED']`, default: `'OPEN'`, indexed)
  * `assignedVolunteer` (ObjectId ➔ `VolunteerProfile`, optional)
  * `assignedAt` (Date)
  * `completedAt` (Date)

### `Notification`
In-app notification entity.
* **Fields:**
  * `user` (ObjectId ➔ `User`, required, indexed)
  * `title` (String, required)
  * `message` (String, required)
  * `type` (String, enum: `['FOOD_AVAILABLE', 'FOOD_CLAIMED', 'COLLECTION_CONFIRMED', 'VOLUNTEER_NEEDED', 'VOLUNTEER_ASSIGNED', 'SYSTEM']`, indexed)
  * `relatedId` (ObjectId, optional)
  * `isRead` (Boolean, default: false, indexed)
  * `createdAt` (Date, default: Date.now)

### `Otp`
Ephemeral storage for email verification tokens.
* **Fields:**
  * `email` (String, required, lowercase, indexed)
  * `otpHash` (String, bcrypt hashed token)
  * `purpose` (String, enum: `['REGISTRATION', 'LOGIN', 'PASSWORD_RESET']`)
  * `attempts` (Number, default: 0)
  * `expiresAt` (Date, required)
  * `createdAt` (Date, expires after 15 minutes via MongoDB TTL index)

---

## 3. Database Indexes

To maintain sub-millisecond query performance and support spatial proximity searches, the following key indexes are configured:

```javascript
// Geospatial Indexing
DonationSchema.index({ pickupLocation: "2dsphere" });
DonorProfileSchema.index({ location: "2dsphere" });
RecipientProfileSchema.index({ location: "2dsphere" });
VolunteerProfileSchema.index({ currentLocation: "2dsphere" });

// Compound Query Optimization
DonationSchema.index({ status: 1, availableUntilDateTime: 1 });
DonationSchema.index({ donor: 1, createdAt: -1 });
ClaimSchema.index({ recipient: 1, createdAt: -1 });
ClaimSchema.index({ qrCode: 1, qrStatus: 1 });
NotificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
VolunteerRequestSchema.index({ status: 1, createdAt: -1 });

// TTL Expiry Indexes
OtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
AadhaarSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
```
