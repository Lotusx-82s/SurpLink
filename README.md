# FOODLINK

A platform that connects surplus-food donors with recipient organizations that can utilize the food.

## Overview

FOODLINK is a full‑stack web application built with:

- **Frontend**: React, Vite, React Router, Axios, Tailwind CSS, Leaflet (OpenStreetMap)
- **Backend**: Node.js, Express.js, MongoDB Atlas, Mongoose, JWT, bcrypt
- **Additional services**: Cloudinary for image uploads, real email OTP verification, QR code collection confirmation

The application supports three user roles (DONOR, RECIPIENT ORGANIZATION, ADMIN) and enforces all business rules on the server side.

## Project Structure

```
FOODLINK/
├─ frontend/            # React app (Vite)
│   ├─ src/
│   │   ├─ components/
│   │   ├─ pages/
│   │   ├─ layouts/
│   │   ├─ services/
│   │   ├─ hooks/
│   │   ├─ context/
│   │   ├─ utils/
│   │   └─ assets/
│   └─ public/
├─ backend/             # Express API
│   ├─ src/
│   │   ├─ config/
│   │   ├─ controllers/
│   │   ├─ routes/
│   │   ├─ models/
│   │   ├─ middleware/
│   │   ├─ services/
│   │   └─ utils/
│   └─ tests/
├─ .env.example         # Environment variable placeholders
└─ README.md
``` 

## Getting Started

1. **Clone the repository** (or create the folder structure as shown above).
2. **Backend**:
   - Copy `.env.example` to `.env` and fill in your secrets.
   - `cd backend && npm install`
   - `npm run dev` (starts the API on `http://localhost:5000`).
3. **Frontend**:
   - `cd frontend && npm install`
   - `npm run dev` (starts Vite on `http://localhost:5173`).
4. Ensure the backend `VITE_API_URL` matches the frontend configuration.

For detailed implementation of each requirement, see the subsequent design documents.
