# FOODLINK Business Workflows & Operations

## 1. Platform Identity & Role

> [!IMPORTANT]
> **FOODLINK is a technology connector and coordination platform between surplus-food donors and recipient organizations. It is not itself a donor, food distributor, transportation fleet, or direct food provider.**
> 
> Food quality, hygiene declarations, transportation execution, and beneficiary distribution remain the operational responsibility of the participating donors and recipient organizations.

---

## 2. Donor Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Donor
    participant Web as Web / Android App
    participant Backend as Vercel Backend
    participant Cloud as Cloudinary
    participant DB as MongoDB Atlas

    Donor->>Web: Fill Surplus Food Form (Title, Category, Expiry, Window)
    Donor->>Web: Complete Quality Checklist (Packed, Temperature, Fresh)
    Donor->>Web: Select Photo
    Web->>Cloud: Upload Image via /api/donations/upload-image
    Cloud-->>Web: Secure HTTPS Cloudinary URL
    Donor->>Web: Submit Donation Listing
    Web->>Backend: POST /api/donations
    Backend->>DB: Store Donation (status: 'AVAILABLE')
    Backend-->>Web: Donation Created & Broadcast to Recipients
    Note over Donor,Web: Donor waits for recipient organization to claim
    Backend-->>Donor: Real-time notification: "Food Claimed by Shelter X"
    Note over Donor,Web: Collection Day: Recipient or Volunteer arrives
    Donor->>Web: Open Claim Details / Present Dynamic QR Code
    Note over Donor: Collector scans QR, reviews food details, and taps Confirm
    Backend-->>Donor: Notification: "Collection Completed Successfully"
```

1. **Registration & Onboarding:** Donor registers as Restaurant, Supermarket, Caterer, Hotel, Corporate Cafeteria, or Individual Donor with location coordinates and contact information.
2. **Surplus Food Creation:** Donor inputs food name, food category (Prepared Meals, Bakery, Produce, Dairy, Packaged Goods), estimated servings/quantity, preparation timestamp, best-before deadline, and pickup time window.
3. **Safety Checklist:** Donor acknowledges 6 standard safety declarations (properly packed, stored at safe temperatures, within use-by period, no unusual smell/appearance).
4. **Photo Upload:** Optional high-resolution photo uploaded to Cloudinary via backend.
5. **Collection Presentation:** Once claimed, the donor dashboard displays the collection details and generates the dynamic QR code for the collector to scan upon physical arrival.

---

## 3. Recipient Organization Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Recipient
    participant Web as Recipient App
    participant Backend as Vercel Backend
    participant DB as MongoDB Atlas

    Recipient->>Web: Browse Available Food (Map or Filtered List)
    Recipient->>Web: Click "Accept Food Donation"
    Web->>Backend: POST /api/claims (Atomic conditional check)
    alt Food already claimed by another recipient
        Backend-->>Web: 409 Conflict: FOOD_ALREADY_CLAIMED
        Web-->>Recipient: Show alert & automatically remove item from list
    else Claim Successful
        Backend->>DB: Update Donation (status: 'CLAIMED') & Insert Claim
        Backend-->>Web: 201 Created: Claim Confirmed
        Note over Web: Item removed from all other recipient dashboards via SSE
    end
    Recipient->>Web: Choose Collection Method:
    alt Self-Collection (Default)
        Recipient->>Web: Assign Internal Staff Representative Name & Contact
    else Optional Volunteer Requested
        Recipient->>Web: Request FoodLink Volunteer Assistance
    end
    Note over Recipient: Collector travels to donor pickup location
    Recipient->>Web: Scan Donor's QR Code
    Web->>Backend: POST /api/qr/verify (Read-only authentication)
    Backend-->>Web: Return Complete Food Details & Verification Status
    Recipient->>Web: Inspect Food Physically & Review Details on Screen
    Recipient->>Web: Tap "Confirm Food Collection"
    Web->>Backend: POST /api/qr/confirm
    Backend->>DB: Mark QR as USED & Record CollectionRecord
    Backend-->>Recipient: Success Screen & Beneficiary Impact Recorded
```

---

## 4. Optional FoodLink Volunteer Workflow

> [!NOTE]
> **Volunteers are strictly OPTIONAL in FOODLINK.**
> 
> * **Standard / Default Collection:**  
>   `Donor → Recipient Representative (Direct Collection)`
> * **Optional Assisted Collection:**  
>   `Donor → FoodLink Volunteer → Recipient Organization`
> 
> A volunteer is involved **only when the recipient organization explicitly requests volunteer transportation assistance**. If no volunteer is requested, the entire volunteer workflow is skipped.

### Step-by-Step Volunteer Flow:
1. **Volunteer Registration:** Community volunteers register with contact details, vehicle type (bike, car, van, on foot), and service area.
2. **Availability Toggle:** Volunteers can toggle their status (`AVAILABLE` / `UNAVAILABLE`) from their dashboard at any time.
3. **Assistance Request:** When a recipient organization cannot pick up food directly, they trigger a volunteer request with pickup and delivery addresses.
4. **Notification Broadcast:** Active, eligible volunteers within the pickup radius receive a high-priority notification: *"Volunteer Assistance Needed for 50 meals"*.
5. **Atomic Acceptance:**
   * The first volunteer to tap **"Accept Mission"** is atomically assigned:
     ```javascript
     const request = await VolunteerRequest.findOneAndUpdate(
       { _id: requestId, status: 'OPEN' },
       { status: 'ASSIGNED', assignedVolunteer: volunteerId },
       { new: true }
     );
     ```
   * If another volunteer accepts simultaneously, they receive an alert: *"Request already accepted by another volunteer."*
   * The mission is immediately removed from other volunteer dashboards in real time.
6. **Pickup Execution:** The assigned volunteer navigates to the donor location, inspects the food, and scans the donor's QR code.
7. **QR Confirmation:** After reviewing food specifications on their mobile screen, the volunteer taps **"Confirm Food Collection"**, certifying transfer.
8. **Delivery & History:** The volunteer delivers the food to the recipient facility. Their profile tracks lifetime missions, meals transported, and hours contributed.

---

## 5. QR Code Lifecycle & Rules

```
┌──────────────┐     Upon Claim     ┌──────────────┐     Collector Arrives     ┌───────────────────────┐
│  GENERATED   │ ─────────────────► │    ACTIVE    │ ────────────────────────► │   SCANNED / VERIFIED  │
└──────────────┘                    └──────────────┘                           └───────────────────────┘
                                                                                           │
                                                                                           ▼
┌──────────────┐     Explicit User Confirmation      ┌─────────────────────────┐
│     USED     │ ◄────────────────────────────────── │ FOOD REVIEW & CHECKLIST │
│ (Invalidated)│                                     └─────────────────────────┘
└──────────────┘
```

### Strict Rules of the QR Authentication Protocol:
1. **Scanning Alone Does NOT Consume the QR:**
   * When the camera scans the QR token, the client executes `POST /api/qr/verify`.
   * The backend validates that the token exists, is active, not expired, and belongs to an authorized actor.
   * **Crucially, the QR remains in the `ACTIVE` state.** The food information is displayed on the screen for full physical inspection.
2. **Confirmation Requires Explicit Human Action:**
   * The collection is completed **only when the collector taps the "Confirm Food / Confirm Collection" button** and optionally enters beneficiary estimates.
   * The client executes `POST /api/qr/confirm`.
3. **Permanent Invalidation:**
   * Upon successful confirmation, the backend atomically transitions the token to `status: 'USED'`, sets `usedAt: new Date()`, updates donation to `COLLECTED`, and records a permanent `CollectionRecord`.
   * A used QR code can **never** be scanned or reused again. Subsequent verification requests return `400 Bad Request` with code `QR_ALREADY_USED`.
4. **Concurrency & Race Conditions:**
   * MongoDB atomic conditional operators (`{ qrCode: token, qrStatus: 'ACTIVE' }`) ensure that even if two confirmation requests arrive in the exact same millisecond, only one transaction succeeds.

---

## 6. Real-Time Notification & Acceptance Synchronization

To ensure consistent operational states across all stakeholders, the system maintains strict real-time acceptance synchronization rules:

### A. Recipient Food Acceptance Rules:
1. **Immediate Backend Claim:** When any recipient claims a donation, backend marks it `CLAIMED` inside an atomic transaction.
2. **Global Real-Time Dismissal:** An SSE broadcast event (`FOOD_CLAIMED`) is dispatched to all connected clients.
3. **Dashboard Cleanup:** The food item is immediately purged from the "Available Food" catalog on **all other recipient dashboards**.
4. **Notification Pruning:** Outstanding "New Food Available" notifications related to that specific donation are automatically dismissed across all non-claiming recipient accounts.
5. **Race Condition Defense:** If a second recipient submits a claim for the same food simultaneously, the backend rejects it with `FOOD_ALREADY_CLAIMED`.

### B. Volunteer Request Acceptance Rules:
1. **Targeted Notifications:** Notifications are broadcast only when a recipient explicitly requests volunteer assistance.
2. **First-Come Assignment:** The first volunteer to confirm acceptance receives the mission.
3. **Instant Invalidation:** The request status shifts to `ASSIGNED`, dismissing the request card and notifications from all other volunteer screens.
4. **Simultaneous Defense:** Subsequent acceptance attempts receive `REQUEST_ALREADY_ASSIGNED`.

---

## 7. Administrator Workflow

1. **Recipient NGO Verification:** Admins review submitted NGO registration certificates, tax exemption docs (80G/12A), or government registration IDs before granting full claiming privileges.
2. **Real-time Overview:** Live metrics on active donations, completed collections, food categories rescued, and geographic distribution.
3. **Dispute Resolution & Audit Logs:** Admins can inspect immutable audit logs for every state transition, claim cancellation, or QR verification event.
4. **Platform Reporting:** Generation of impact summaries (total kilograms/portions redirected, community organizations served) for stakeholders and grant reporting.
