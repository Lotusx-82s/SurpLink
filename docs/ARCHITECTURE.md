# FOODLINK System Architecture & Technical Design

## 1. Executive Summary & Platform Concept

**FOODLINK** is an enterprise-grade digital coordination platform engineered to eliminate surplus food waste by connecting food donors (restaurants, caterers, supermarkets, events, hotels) with verified recipient organizations (shelters, orphanages, community kitchens, NGOs).

> **Core Operating Principle:**  
> **FOODLINK is a connector and coordinator between surplus-food donors and recipient organizations. It is not itself a donor, food distributor, or direct food provider.**

---

## 2. High-Level Architecture Topology

The application is deployed as a unified codebase that powers both a desktop-optimized web application and an installable Android APK.

```mermaid
flowchart TD
    subgraph Clients["Client Platforms (Single Codebase)"]
        WEB["Windows Desktop Web<br/>(Chrome / Edge / Firefox)"]
        APK["Android Mobile APK<br/>(Capacitor 8 / Android 8.0 - 15)"]
    end

    subgraph API["Backend Services (Vercel Serverless)"]
        VERCEL_ROUTER["Vercel Edge / API Gateway<br/>https://surplink.vercel.app/api/*"]
        EXPRESS_APP["Express.js Serverless Runtime<br/>(api/index.js -> backend/src/app.js)"]
        AUTH_MW["Security & Auth Middleware<br/>(JWT, Role RBAC, Rate Limit)"]
        SSE_SERVICE["Real-Time Sync Engine<br/>(Server-Sent Events / EventSource)"]
    end

    subgraph CloudServices["External Cloud & Data Infrastructure"]
        MONGO["MongoDB Atlas<br/>(Replica Set / Atomic Transactions)"]
        CLOUDINARY["Cloudinary Media Storage<br/>(Managed via CLOUDINARY_URL)"]
        SMTP["Transactional Email Provider<br/>(SMTP: SendGrid / Brevo / AWS SES)"]
        OSM["OpenStreetMap & Nominatim<br/>(Geocoding & Interactive Maps)"]
    end

    WEB -->|"HTTPS / WSS (Relative /api)"| VERCEL_ROUTER
    APK -->|"HTTPS (BaseURL: https://surplink.vercel.app)"| VERCEL_ROUTER
    VERCEL_ROUTER --> EXPRESS_APP
    EXPRESS_APP --> AUTH_MW
    EXPRESS_APP --> SSE_SERVICE
    EXPRESS_APP -->|"Mongoose ODM / Transactions"| MONGO
    EXPRESS_APP -->|"Multer / Cloudinary SDK"| CLOUDINARY
    EXPRESS_APP -->|"Nodemailer TLS"| SMTP
    WEB -.->|"Tile & Reverse Geocoding"| OSM
    APK -.->|"Tile & Reverse Geocoding"| OSM
```

---

## 3. Dual-Platform Request Flows

### A. Windows Desktop / Laptop Web Application
```
[Browser (Chrome / Edge / Firefox)]
   │
   ├─► React 18 / Vite SPA (Tailwind CSS, Leaflet, Chart.js)
   │     │
   │     ├─► Axios (BaseURL: '') ──► Relative request: /api/...
   │     └─► EventSource ──────────► Relative stream: /api/sync/events
   ▼
[Vercel Serverless Edge Function (api/index.js)]
   ▼
[Express Application (backend/src/app.js)]
   ├─► CORS Validator (Allows https://surplink.vercel.app)
   ├─► JWT / RBAC Middleware
   ▼
[MongoDB Atlas Replica Set] ─── [Cloudinary Storage] ─── [SMTP Email Gateway]
```

### B. Android Mobile Application (Capacitor APK)
```
[Android Native Container (org.foodlink.app)]
   │
   ├─► Android System WebView (Origin: https://localhost)
   ├─► Capacitor Plugins (@capacitor/camera, @capacitor/network, @capacitor/geolocation)
   │     │
   │     ├─► Axios (BaseURL: 'https://surplink.vercel.app') ──► Production HTTPS API
   │     ├─► EventSource ────────────────────────────────────► Remote SSE stream
   │     └─► HTML5 Camera Stream (html5-qrcode) ──────────────► Native Camera Feed
   ▼
[Vercel Serverless Edge Function (api/index.js)]
   ▼
[Express Application (backend/src/app.js)]
   ├─► CORS Validator (Explicitly matches https://localhost & capacitor://localhost)
   ├─► JWT / RBAC Middleware
   ▼
[MongoDB Atlas Replica Set] ─── [Cloudinary Storage] ─── [SMTP Email Gateway]
```

---

## 4. Security & Business Integrity Design

### 1. Authentication & Session Management
- **Stateless JWT Tokens:** Encoded with user ID, role, and email; validated cryptographically on every protected request.
- **Password Protection:** Strictly hashed using `bcrypt` (10 salt rounds). Plaintext passwords are never stored and never returned in API payloads (`select: false`).
- **Production Email OTP:** Generated securely server-side using cryptographically random 6-digit tokens. Expirations, verification attempts (max 5), and resend cooldowns (60s) are enforced in database collections.

### 2. IDOR Prevention & Role-Based Access Control (RBAC)
- **Role Verification:** Express middleware (`requireRole('DONOR')`, `requireRole('RECIPIENT')`, `requireRole('VOLUNTEER')`, `requireRole('ADMIN')`) guarantees that actions can only be triggered by the intended party.
- **Resource Ownership Guards:** Claims, donations, collections, and notifications verify `userId` or profile ownership server-side prior to executing mutations.

### 3. Claim Race Condition Prevention & Atomic Transitions
- Food donations cannot be double-claimed. Claim creation utilizes atomic MongoDB conditions:
  ```javascript
  const donation = await Donation.findOneAndUpdate(
    { _id: donationId, status: 'AVAILABLE' },
    { status: 'CLAIMED' },
    { new: true, session }
  );
  if (!donation) throw new Error('FOOD_ALREADY_CLAIMED');
  ```
- If two recipient organizations tap "Accept" simultaneously, exactly one succeeds and the other receives a deterministic `409 Conflict` (`FOOD_ALREADY_CLAIMED`).

### 4. Offline Guardrails
- **No Local Fake Sync:** The frontend monitors network connectivity via `navigator.onLine` and `@capacitor/network`.
- If a user loses internet connectivity, an informative offline banner is displayed globally.
- Critical operations—especially QR collection confirmation—are hard-blocked client-side and server-side:
  > *"Cannot confirm collection while offline. Please connect to the internet to complete collection confirmation with the server."*

---

## 5. Media & Asset Architecture (Cloudinary)

Food donation photos are managed via Cloudinary using the single unified configuration variable:
```bash
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
```

### Upload Workflow:
1. **Client Selection:** User selects image or captures photo using native camera.
2. **Client-Side Validation:** Checked for MIME type (`image/jpeg`, `image/png`, `image/webp`), valid extension, and maximum 5MB limit.
3. **Backend Streaming:** Streamed in memory using `multer.memoryStorage()` directly to Cloudinary via `cloudinary.uploader.upload_stream`.
4. **Asset Replacement & Deletion:** When a donation photo is updated or a donation is deleted, the old Cloudinary public ID is destroyed via `cloudinary.uploader.destroy()`.

---

## 6. Real-Time Synchronization Engine

FOODLINK implements real-time dashboard updates via Server-Sent Events (SSE) routed through `/api/sync/events`:
- **Event Broadcaster:** Emits targeted updates when donations are listed (`FOOD_POSTED`), claimed (`FOOD_CLAIMED`), or collected (`FOOD_COLLECTED`), as well as volunteer requests (`VOLUNTEER_REQUEST_CREATED`, `VOLUNTEER_REQUEST_ACCEPTED`).
- **Recipient Coordination:** When one recipient accepts a food listing, all other connected recipient dashboards receive a broadcast instruction to instantly hide the item and dismiss related notifications without requiring a page refresh.
