# FOODLINK — Surplus Food Rescue & Coordination Platform

[![Production Status](https://img.shields.io/badge/Production-Live%20on%20Vercel-success?style=for-the-badge&logo=vercel)](https://surplink.vercel.app)
[![Android APK](https://img.shields.io/badge/Android%20APK-Capacitor%208-green?style=for-the-badge&logo=android)](https://github.com/Lotusx-82s/SurpLink)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

> [!IMPORTANT]
> **FOODLINK is a technology connector and coordination platform between surplus-food donors and recipient organizations. It is not itself a donor, food distributor, transportation fleet, or direct food provider.**

---

## 1. Overview & Problem Statement

Every day, commercial kitchens, restaurants, caterers, grocery stores, and event organizers generate substantial amounts of fresh, edible surplus food that ends up in landfills. Simultaneously, local shelters, orphanages, and community feeding programs struggle to meet the daily nutritional needs of vulnerable populations.

**FOODLINK** bridges this gap by providing an end-to-end digital coordination network that:
* Enables food donors to publish excess food listings in seconds with verifiable safety declarations.
* Empowers verified recipient organizations to discover and atomically accept surplus food within their service radius.
* Supports an optional community volunteer network for transportation assistance.
* Guarantees transparency and chain-of-custody verification through non-destructive, single-use QR collection authentication.
* Operates seamlessly across desktop browsers (Windows, macOS, Linux) and Android mobile devices from a **single, unified codebase**.

---

## 2. Platform Architecture & Single-Codebase Strategy

FOODLINK is engineered with a decoupled client-server architecture deployed on **Vercel** and containerized for Android via **Capacitor 8**.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        SINGLE REACT/VITE CODEBASE                      │
├───────────────────────────────────┬────────────────────────────────────┤
│   Windows Desktop / Web App       │       Android Mobile APK           │
│   (Chrome / Edge / Firefox)       │       (Capacitor 8 Container)      │
└─────────────────┬─────────────────┴──────────────────┬─────────────────┘
                  │                                    │
                  ▼                                    ▼
       Relative /api Routing               Remote BaseURL Routing
       (Same-Origin on Vercel)             (https://surplink.vercel.app)
                  │                                    │
                  └─────────────────┬──────────────────┘
                                    │
                                    ▼
                   ┌──────────────────────────────────┐
                   │    Vercel Serverless Gateway     │
                   │      (Express.js / API)          │
                   └────────────────┬─────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        ▼                           ▼                           ▼
┌──────────────┐            ┌──────────────┐            ┌──────────────┐
│MongoDB Atlas │            │  Cloudinary  │            │  SMTP Email  │
│(Replica Set) │            │ (Media CDN)  │            │  (OTP Auth)  │
└──────────────┘            └──────────────┘            └──────────────┘
```

Detailed architectural documentation: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## 3. Core Stakeholder Workflows

### A. Donor Workflow
1. **Listing Creation:** Donors (restaurants, caterers, stores, hotels) specify food name, category, portions, preparation timestamp, best-before deadline, and pickup time window.
2. **Safety Declarations:** Donors complete 6 standard quality acknowledgments (hygienically prepared, packaged, stored at temperature, clean appearance).
3. **Photo Capture:** Optional food photo upload handled securely via Cloudinary.
4. **Collection Presentation:** When claimed, the donor presents a dynamic, one-time QR code to the collector at the physical pickup site.

### B. Recipient Organization Workflow
1. **Discovery:** Verified shelters, orphanages, and NGOs browse available surplus food on an interactive map or filterable list.
2. **Atomic Acceptance:** Clicking "Accept Food" initiates an atomic backend lock. If another recipient accepts at the same moment, the platform safely rejects the duplicate claim (`FOOD_ALREADY_CLAIMED`).
3. **Fulfillment Selection:** Recipient chooses between **Self-Collection** (assigning an internal representative) or **Requesting a FoodLink Volunteer**.
4. **Physical Inspection & QR Confirmation:** Collector arrives at the donor location, scans the QR code to review complete food details on-screen, inspects the food, and taps **"Confirm Food Collection"**.

### C. Optional FoodLink Volunteer Workflow
> **Volunteers are strictly OPTIONAL in FOODLINK.**
> * **Standard / Default Collection:** `Donor → Recipient Representative`
> * **Assisted Collection:** `Donor → FoodLink Volunteer → Recipient Organization`

A volunteer is involved **only when the recipient organization explicitly requests volunteer transportation assistance**.
* Eligible volunteers receive targeted push/SSE alerts for nearby open requests.
* The first volunteer to tap **"Accept Mission"** receives atomic assignment.
* The volunteer travels to the donor, scans the QR code, physically verifies the food, and confirms collection.
* The volunteer delivers the food to the recipient facility.

### D. Administrator Workflow
* Review legal NGO registration documents (DARPAN / 80G / 12A / Society certificates).
* Supervise real-time platform impact analytics (portions diverted, active donations, completion rates).
* Audit immutable state transition logs and resolve disputed collections.

Detailed workflow guides: [docs/WORKFLOWS.md](docs/WORKFLOWS.md).

---

## 4. QR Collection Protocol

The FOODLINK QR authentication system enforces strict chain-of-custody verification:

$$\text{GENERATED} \longrightarrow \text{ACTIVE} \longrightarrow \text{SCANNED / VERIFIED} \longrightarrow \text{REVIEWED} \longrightarrow \text{CONFIRMED} \longrightarrow \text{USED}$$

### Crucial Safeguards:
1. **Scanning Alone Does NOT Consume the QR:** Scanning the QR code triggers `POST /api/qr/verify`, which returns the complete food specifications, donor details, and safety checklist for review. The QR code **remains ACTIVE**.
2. **Confirmation Requires Explicit Human Action:** The collection is concluded only after the collector inspects the food and taps **"Confirm Food Collection"** (`POST /api/qr/confirm`).
3. **Permanent Invalidation:** Once confirmed, the backend atomically transitions the token to `USED`. A used QR code can **never** be rescanned or reused.
4. **Offline Protection:** Collections cannot be confirmed while offline. If a device has no internet connection, the action is blocked to prevent untracked inventory divergence.

---

## 5. Real-Time Notification & Acceptance Synchronization

* **Atomic Claims:** When a recipient claims a donation, the backend atomically marks it `CLAIMED`.
* **Instant Dashboard Purge:** All other recipient dashboards receive an SSE instruction to remove the item from view immediately.
* **Notification Pruning:** Outstanding "New Food Available" notifications related to that donation are purged across other recipient accounts.
* **Volunteer Synchronization:** When one volunteer accepts an assistance request, the mission instantly disappears from all other volunteer screens.

---

## 6. Technology Stack

| Layer | Technologies |
|---|---|
| **Web Frontend** | React 18, Vite 5, Tailwind CSS, Leaflet, React-Leaflet, Chart.js, HTML5-QRCode |
| **Mobile Runtime** | Capacitor 8 (Android Platform, Camera, Geolocation, Network, Status Bar) |
| **Backend API** | Node.js, Express.js, Vercel Serverless Functions (`api/index.js`) |
| **Database** | MongoDB Atlas (Mongoose ODM, Replica Set, Geospatial 2dsphere indexes) |
| **Media Storage** | Cloudinary CDN (managed securely via single `CLOUDINARY_URL`) |
| **Transactional Email** | Nodemailer (SMTP: SendGrid / Brevo / AWS SES / Postmark) |
| **Geocoding & Maps** | OpenStreetMap, Leaflet Tile Layer, Nominatim Search API |

---

## 7. Project Structure

```
SurpLink/
├── api/                           # Vercel Serverless Gateway
│   └── index.js                   # Serverless entry delegating to backend Express app
├── backend/                       # Express.js REST API & Business Logic
│   ├── src/
│   │   ├── config/                # Database (Mongoose) connection & configs
│   │   ├── middleware/            # JWT authentication, role guards (RBAC), rate limits
│   │   ├── models/                # Mongoose schemas (User, Donation, Claim, QR, etc.)
│   │   ├── routes/                # REST endpoints (auth, donations, claims, qr, admin)
│   │   ├── services/              # Cloudinary, Email OTP, Notification & SSE Sync
│   │   └── app.js                 # Express server configuration & CORS rules
│   ├── .env.example               # Backend environment variable template
│   └── package.json
├── frontend/                      # React / Vite SPA (Shared Web & Mobile Codebase)
│   ├── android/                   # Capacitor native Android Gradle project
│   │   ├── app/
│   │   │   ├── src/main/AndroidManifest.xml  # Android permissions & activity config
│   │   │   └── build.gradle                  # Android compile & target SDK configurations
│   │   └── gradlew.bat            # Gradle wrapper executable
│   ├── src/
│   │   ├── components/            # UI components (QRCameraScanner, OfflineBanner, etc.)
│   │   ├── config/api.js          # Dynamic platform base URL switcher (Capacitor vs Web)
│   │   ├── context/               # AuthContext, Global state
│   │   ├── hooks/                 # useRealtimeSync (SSE EventSource listener)
│   │   ├── pages/                 # Role dashboards, QR verification, Donation creation
│   │   └── App.jsx
│   ├── capacitor.config.json      # Capacitor app metadata (org.foodlink.app)
│   ├── .env.example               # Frontend environment template
│   └── package.json
├── docs/                          # Comprehensive Technical Documentation
│   ├── ARCHITECTURE.md            # System design, data flows, and security model
│   ├── WORKFLOWS.md               # Detailed lifecycle breakdowns for all 4 roles
│   ├── API.md                     # Complete REST API reference
│   ├── DATABASE.md                # Schema definitions, relations, and index strategies
│   └── ANDROID.md                 # Capacitor build, packaging, and APK instructions
├── FOODLINK-debug.apk             # Compiled Android debug APK binary
├── .env.example                   # Master environment variable template
├── .gitignore                     # Git ignore rules (secrets, build output, binaries)
├── package.json                   # Root monorepo workspace configuration
└── vercel.json                    # Vercel deployment and routing rules
```

---

## 8. Environment Variables

Create your local `.env` files using `.env.example` templates. **Never commit actual credentials to Git.**

### Backend / Serverless Variables (`backend/.env`):
```bash
# Database & Core
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/foodlink?retryWrites=true&w=majority
JWT_SECRET=your_cryptographically_secure_jwt_secret
FRONTEND_URL=https://surplink.vercel.app
PORT=5000
NODE_ENV=production

# Cloudinary (Production uses single unified URI)
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>

# Transactional Email (SMTP for OTP)
EMAIL_HOST=smtp.sendgrid.net
EMAIL_PORT=587
EMAIL_USER=apikey
EMAIL_PASSWORD=your_transactional_email_api_key
EMAIL_FROM="FOODLINK Verification" <noreply@foodlink.org>
EMAIL_SECURE=false
```

### Frontend Variables (`frontend/.env`):
```bash
# On web: Leave empty for same-origin Vercel deployment.
# For local frontend running independently against local backend:
VITE_API_URL=http://localhost:5000
```

---

## 9. Local Development Setup

### Prerequisites
* **Node.js:** v18.x or v20.x
* **npm:** v9.x or v10.x
* **MongoDB:** Local instance or free MongoDB Atlas cluster
* **Java:** OpenJDK 21 LTS (for Android build)

### Step 1: Clone and Install Dependencies
```bash
git clone https://github.com/Lotusx-82s/SurpLink.git
cd SurpLink

# Install all workspace dependencies
npm install
```

### Step 2: Configure Environment
Copy `.env.example` to `backend/.env` and update with your MongoDB Atlas URI, JWT Secret, Cloudinary URL, and SMTP credentials.

### Step 3: Start Development Servers
From the root directory:
```bash
# Terminal 1: Start Backend API (Port 5000)
npm run dev:backend

# Terminal 2: Start Frontend Web App (Port 5173)
npm run dev:frontend
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 10. Android Mobile App (Capacitor & APK)

The Android APK is generated directly from the web build using Capacitor.

* **App Name:** `FOODLINK`
* **Package Identifier:** `org.foodlink.app`
* **Target SDK:** Android 34 / 35 / 36 (compatible with Android 8.0 Oreo through Android 15)

### Build the APK (PowerShell):
```powershell
# Run the automated build script from the repository root:
npm run android:build
```
This script compiles the production Vite bundle, synchronizes Capacitor assets and plugins, and invokes `./gradlew.bat assembleDebug`.

The generated APK will be placed at:
* **Project Root:** `FOODLINK-debug.apk`
* **Gradle Output:** `frontend/android/app/build/outputs/apk/debug/app-debug.apk`

### Installing on Device:
```powershell
adb install -r FOODLINK-debug.apk
```
Or transfer `FOODLINK-debug.apk` to your Android device via USB/Drive and install directly.

Detailed Android documentation: [docs/ANDROID.md](docs/ANDROID.md).

---

## 11. Production Deployment on Vercel

The production repository is pre-configured for zero-configuration deployment on **Vercel**:
* **Frontend:** Built via `vite build` into `frontend/dist/`.
* **Backend:** Served serverless through `api/index.js`, executing the Express router with automatic MongoDB connection pooling.
* **CORS Support:** Automatically whitelists production domain (`https://surplink.vercel.app`) as well as mobile Capacitor origins (`https://localhost`, `capacitor://localhost`).

### Deploying Updates:
Pushing to the `main` branch automatically triggers a production deployment on Vercel:
```bash
git add .
git commit -m "feat: New updates"
git push origin main
```

---

## 12. Security Best Practices & Maintenance Checklist

* [x] **No Secrets in Source:** No passwords, OTPs, MongoDB URIs, or Cloudinary secrets exist in Git.
* [x] **Strict CORS:** Only authorized web origins and Capacitor mobile schemes can query the API.
* [x] **Atomic Claim Guards:** Double claims are physically prevented by database concurrency locks.
* [x] **Non-destructive QR Flow:** Scans authenticate and review food; confirmation requires explicit user action.
* [x] **Offline Protection:** Irreversible collections are blocked without active server connectivity.
* [x] **Real-Time Consistency:** Instant multi-client synchronization via Server-Sent Events.

---

## 13. License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
