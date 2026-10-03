# FOODLINK REST API Specification

All requests use `application/json` (or `multipart/form-data` for file uploads).  
Protected endpoints require an `Authorization` header with a valid JSON Web Token:
```http
Authorization: Bearer <jwt_token>
```

---

## 1. Authentication & Identity Endpoints

### `POST /api/auth/send-otp`
Sends a 6-digit verification code to the user's email address.
* **Rate Limits:** 5 requests per 15 minutes per IP; 60-second cooldown per email.
* **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "purpose": "REGISTRATION" // or "LOGIN", "PASSWORD_RESET"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Verification OTP sent to your email.",
    "cooldownSeconds": 60
  }
  ```

### `POST /api/auth/verify-otp`
Validates an email OTP.
* **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "otp": "492018",
    "purpose": "REGISTRATION"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "OTP verified successfully."
  }
  ```

### `POST /api/auth/register`
Creates a new user account with role-specific profile data.
* **Request Body:**
  ```json
  {
    "name": "Green Bistro",
    "email": "contact@greenbistro.com",
    "password": "SecurePassword123!",
    "role": "DONOR", // "DONOR" | "RECIPIENT" | "VOLUNTEER"
    "phone": "+919876543210",
    "address": "123 Market St, Bengaluru",
    "location": { "lat": 12.9716, "lng": 77.5946 },
    "donorType": "RESTAURANT" // or recipientType: "SHELTER"
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "success": true,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "651f...",
      "name": "Green Bistro",
      "email": "contact@greenbistro.com",
      "role": "DONOR"
    }
  }
  ```

### `POST /api/auth/login`
Authenticates a user via email and password.
* **Request Body:**
  ```json
  {
    "email": "contact@greenbistro.com",
    "password": "SecurePassword123!"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "651f...",
      "name": "Green Bistro",
      "email": "contact@greenbistro.com",
      "role": "DONOR"
    }
  }
  ```

### `GET /api/auth/me`
Fetches the current authenticated user's profile and permissions.
* **Headers:** `Authorization: Bearer <token>`
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "user": {
      "id": "651f...",
      "name": "Green Bistro",
      "email": "contact@greenbistro.com",
      "role": "DONOR",
      "isVerified": true
    }
  }
  ```

---

## 2. Surplus Food Donations Endpoints

### `POST /api/donations/upload-image`
Uploads a food photo to Cloudinary.
* **Headers:** `Authorization: Bearer <token>` (Role: `DONOR`)
* **Content-Type:** `multipart/form-data`
* **Form Field:** `image` (binary file, JPG/PNG/WEBP, max 5MB)
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "imageUrl": "https://res.cloudinary.com/<cloud>/image/upload/v.../donations/photo.jpg",
    "publicId": "foodlink/donations/xyz123"
  }
  ```

### `POST /api/donations`
Creates a surplus food donation listing.
* **Headers:** `Authorization: Bearer <token>` (Role: `DONOR`)
* **Request Body:**
  ```json
  {
    "foodName": "Fresh Vegetarian Rice & Curry",
    "category": "Prepared Meals",
    "quantity": "40 Servings",
    "foodType": "Veg",
    "storageRequirement": "Keep Hot / Warm",
    "prepDateTime": "2026-10-03T12:00:00Z",
    "bestBeforeDateTime": "2026-10-03T20:00:00Z",
    "availableUntilDateTime": "2026-10-03T19:00:00Z",
    "pickupDate": "2026-10-03",
    "pickupStartTime": "14:00",
    "pickupEndTime": "18:00",
    "pickupAddress": "123 Market St, Bengaluru",
    "pickupLocation": { "type": "Point", "coordinates": [77.5946, 12.9716] },
    "imageUrl": "https://res.cloudinary.com/...",
    "safetyChecklist": [
      "Prepared recently",
      "Properly packed",
      "Stored appropriately",
      "Within use-by period",
      "No unusual smell/appearance",
      "Suitable for collection"
    ]
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "success": true,
    "donation": {
      "id": "651f8a...",
      "foodName": "Fresh Vegetarian Rice & Curry",
      "status": "AVAILABLE"
    }
  }
  ```

### `GET /api/donations/available`
Retrieves currently available food donations.
* **Query Parameters:** `lat`, `lng`, `distance` (km), `category`, `foodType`
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "donations": [
      {
        "id": "651f8a...",
        "foodName": "Fresh Vegetarian Rice & Curry",
        "category": "Prepared Meals",
        "quantity": "40 Servings",
        "status": "AVAILABLE",
        "donor": { "organizationName": "Green Bistro" }
      }
    ]
  }
  ```

### `GET /api/donations/my`
Returns food listings created by the authenticated donor.
* **Headers:** `Authorization: Bearer <token>` (Role: `DONOR`)

---

## 3. Food Claims & Acceptance Endpoints

### `POST /api/claims`
Atomically claims an available food donation.
* **Headers:** `Authorization: Bearer <token>` (Role: `RECIPIENT`)
* **Request Body:**
  ```json
  {
    "donationId": "651f8a...",
    "collectionMethod": "SELF", // or "VOLUNTEER_REQUESTED"
    "representativeName": "Ramesh Kumar",
    "representativePhone": "+919876500000",
    "pickupEstimatedTime": "2026-10-03T16:30:00Z"
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "success": true,
    "claim": {
      "id": "651fcb...",
      "status": "APPROVED",
      "donation": "651f8a...",
      "qrCode": "64_char_crypto_token"
    }
  }
  ```
* **Error Response (409 Conflict):**
  ```json
  {
    "success": false,
    "code": "FOOD_ALREADY_CLAIMED",
    "message": "This food listing has already been accepted by another recipient organization."
  }
  ```

### `GET /api/claims/my`
Retrieves claims made by the authenticated recipient organization.

---

## 4. QR Verification & Confirmation Endpoints

### `POST /api/qr/verify`
Authenticates a dynamic QR token and returns food information for review.  
**DOES NOT mark the QR code as used.**
* **Headers:** `Authorization: Bearer <token>`
* **Request Body:**
  ```json
  {
    "token": "a4f89d3810c9b2..."
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "qrStatus": "ACTIVE",
    "food": {
      "name": "Fresh Vegetarian Rice & Curry",
      "category": "Prepared Meals",
      "quantity": "40 Servings",
      "storageRequirement": "Keep Hot / Warm",
      "prepDateTime": "2026-10-03T12:00:00Z",
      "bestBeforeDateTime": "2026-10-03T20:00:00Z"
    },
    "donor": {
      "organizationName": "Green Bistro",
      "contactPhone": "+919876543210",
      "pickupAddress": "123 Market St, Bengaluru"
    },
    "checklist": [
      "Prepared recently",
      "Properly packed",
      "Stored appropriately",
      "Within use-by period",
      "No unusual smell/appearance",
      "Suitable for collection"
    ]
  }
  ```

### `POST /api/qr/confirm`
Explicit human confirmation that completes collection and permanently destroys the QR code.
* **Headers:** `Authorization: Bearer <token>`
* **Request Body:**
  ```json
  {
    "token": "a4f89d3810c9b2...",
    "beneficiariesServedEstimate": 40,
    "checklistAcknowledged": true,
    "notes": "Food collected in excellent condition in insulated containers."
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Food collection successfully confirmed and recorded.",
    "collection": {
      "id": "651ffd...",
      "collectedAt": "2026-10-03T15:10:00Z",
      "status": "COMPLETED"
    }
  }
  ```
* **Error Response (400 Bad Request):**
  ```json
  {
    "success": false,
    "code": "QR_ALREADY_USED",
    "message": "This QR code has already been used to confirm this collection and cannot be reused."
  }
  ```

---

## 5. Volunteer & Volunteer Request Endpoints

### `POST /api/volunteer-requests`
Recipient requests volunteer transport assistance.
* **Headers:** `Authorization: Bearer <token>` (Role: `RECIPIENT`)
* **Request Body:**
  ```json
  {
    "claimId": "651fcb...",
    "pickupAddress": "123 Market St",
    "deliveryAddress": "45 Shelter Road",
    "urgency": "NORMAL",
    "notes": "Requires 2 storage boxes"
  }
  ```

### `GET /api/volunteer-requests/available`
Volunteers view active, unassigned transportation missions.
* **Headers:** `Authorization: Bearer <token>` (Role: `VOLUNTEER`)

### `POST /api/volunteer-requests/:id/accept`
Atomically assigns the mission to the authenticated volunteer.
* **Headers:** `Authorization: Bearer <token>` (Role: `VOLUNTEER`)

### `PUT /api/volunteer/availability`
Toggles volunteer status between available and off-duty.
* **Headers:** `Authorization: Bearer <token>` (Role: `VOLUNTEER`)
* **Request Body:** `{ "isAvailable": true }`

---

## 6. Real-Time Sync & Notifications Endpoints

### `GET /api/sync/events`
Server-Sent Events (SSE) connection stream for live dashboard state updates.
* **Query Parameters:** `?token=<jwt_token>`
* **Content-Type:** `text/event-stream`
* **Event Types:**
  * `FOOD_POSTED`
  * `FOOD_CLAIMED`
  * `FOOD_COLLECTED`
  * `VOLUNTEER_REQUEST_CREATED`
  * `VOLUNTEER_REQUEST_ACCEPTED`
  * `NOTIFICATION_UPDATE`

### `GET /api/notifications`
Fetches user notifications.
* **Headers:** `Authorization: Bearer <token>`

### `PATCH /api/notifications/read-all`
Marks all notifications as read for current user.
* **Headers:** `Authorization: Bearer <token>`

---

## 7. Analytics & Admin Endpoints

### `GET /api/analytics/dashboard`
Returns live MongoDB aggregation metrics (total donors, recipients, food quantity connected, completed collections).

### `GET /api/admin/overview`
High-level operational stats for administrator view.

### `PATCH /api/admin/recipients/:id/verify`
Admin approval or rejection of recipient organization legal verification documents.
