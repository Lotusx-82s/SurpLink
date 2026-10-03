# FOODLINK Android Application & Capacitor Build Guide

The FOODLINK Android application packages the production React/Vite web application into an installable Android APK using **Capacitor 8**. The native wrapper communicates directly with the shared production Vercel backend (`https://surplink.vercel.app`), MongoDB Atlas, and Cloudinary.

---

## 1. Application Metadata

| Property | Value |
|---|---|
| **App Name** | `FOODLINK` |
| **Package Name / Application ID** | `org.foodlink.app` |
| **Android Native Directory** | `frontend/android` |
| **Minimum SDK** | API 26 (Android 8.0 Oreo) |
| **Target / Compile SDK** | API 34 / 35 / 36 (Android 14 / 15) |
| **Java Toolchain** | OpenJDK 21 (Temurin 21 LTS) |
| **Capacitor Version** | 8.5.2 |
| **Default APK Output** | `FOODLINK-debug.apk` (Project Root) |

---

## 2. Android Manifest Permissions

Configured in `frontend/android/app/src/main/AndroidManifest.xml`:

```xml
<!-- Network Connectivity -->
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

<!-- Camera & Barcode/QR Scanning -->
<uses-permission android:name="android.permission.CAMERA" />
<uses-feature android:name="android.hardware.camera" android:required="false" />

<!-- Location & Proximity Map Filtering -->
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />

<!-- Media & Photo Uploads (Cloudinary) -->
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
```

---

## 3. Production API Routing Mechanism

To ensure the APK does not rely on local network IP addresses or hardcoded development servers:

1. **Platform Detection ([`frontend/src/config/api.js`](file:///c:/Users/Admin/OneDrive/Documents/SurpLink/frontend/src/config/api.js)):**
   ```javascript
   export const isNativePlatform = () => {
     try {
       return Capacitor.isNativePlatform();
     } catch {
       return false;
     }
   };

   export const API_BASE_URL = isNativePlatform()
     ? (import.meta.env.VITE_API_URL || 'https://surplink.vercel.app').replace(/\/+$/, '')
     : (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
   ```
2. **Behavior on Web Browsers:** Uses relative paths (`/api/...`) to leverage same-origin routing on Vercel.
3. **Behavior on Android APK:** Automatically routes all Axios HTTP calls and SSE EventSource streams to `https://surplink.vercel.app`.
4. **Backend CORS Compatibility ([`backend/src/app.js`](file:///c:/Users/Admin/OneDrive/Documents/SurpLink/backend/src/app.js)):**  
   The Vercel backend's CORS whitelist explicitly includes:
   * `https://localhost` (Capacitor Android default HTTPS origin)
   * `capacitor://localhost`

---

## 4. Building the Android APK

### Prerequisites
* **Node.js:** v18 or v20+
* **Java Development Kit:** OpenJDK 21 LTS installed and configured in `JAVA_HOME`.
* **Android SDK:** Installed at `$env:USERPROFILE\AppData\Local\Android\Sdk` with `platform-tools` and `build-tools 34.0.0` or `35.0.0`.

### Step-by-Step Build Command (PowerShell):

```powershell
# 1. Navigate to frontend, build web assets, and sync with native Android wrapper
cd c:\Users\Admin\OneDrive\Documents\SurpLink\frontend
npm run build
npx cap sync android

# 2. Set environment paths
$env:JAVA_HOME = "$env:USERPROFILE\.jdk21"
$env:ANDROID_HOME = "$env:USERPROFILE\AppData\Local\Android\Sdk"

# 3. Compile the debug APK
cd android
.\gradlew.bat assembleDebug

# 4. Copy to project root for easy distribution
Copy-Item -Path "app\build\outputs\apk\debug\app-debug.apk" -Destination "..\..\FOODLINK-debug.apk" -Force
```

Alternatively, from the repository root:
```powershell
npm run android:build
```

---

## 5. Installing the APK on a Device

### Option A: Via USB Debugging (ADB)
1. Enable **Developer Options** on your Android device (Settings ➔ About Phone ➔ tap "Build Number" 7 times).
2. Enable **USB Debugging** in Developer Options.
3. Connect your Android phone to your PC via USB cable.
4. Run:
   ```powershell
   adb devices
   adb install -r "c:\Users\Admin\OneDrive\Documents\SurpLink\FOODLINK-debug.apk"
   ```

### Option B: Direct File Transfer
1. Transfer `FOODLINK-debug.apk` to your phone via USB cable, Google Drive, WhatsApp, or local network share.
2. Tap the APK in your phone's File Manager.
3. When prompted, toggle "Allow from this source" (standard prompt for side-loaded apps).
4. Tap **Install** and open **FOODLINK**.

---

## 6. Key Mobile Features & Behavior

1. **Camera QR Scanning:**
   * Uses HTML5 QR scanning engine with live video feed preview.
   * Prompts the user for runtime Android camera permissions.
   * If permission is denied or camera is unavailable, users can immediately toggle to manual code input.
2. **Offline Detection & Protection:**
   * Global network listener displays a red alert banner when device loses data/WiFi connectivity.
   * Prevents false offline confirmations: QR collection confirmation is strictly disabled while offline to prevent inconsistent inventory states.
3. **Food Photo Capture & Upload:**
   * Selecting "Add Photo" opens the native Android Intent chooser, allowing donors to take a picture on the spot or pick an image from their gallery.
   * Images are compressed, validated (max 5MB, JPG/PNG/WEBP), and streamed to Cloudinary through the production API.
4. **Touch & Ergonomics:**
   * All navigation items, buttons, and form inputs are sized for touch targets of at least 44×44px with responsive Tailwind layouts.

---

## 7. Production Release & Signing (Future Note)

The debug build uses the standard Android debug keystore. For release on Google Play Store:
1. Generate a production keystore:
   ```powershell
   keytool -genkey -v -keystore foodlink-release.keystore -alias foodlink -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Configure signing parameters in `frontend/android/app/build.gradle` (using secure CI environment variables).
3. Build the release bundle:
   ```powershell
   .\gradlew.bat bundleRelease
   ```
4. **Security Notice:** Never commit `.keystore`, `.jks`, or keystore passwords to Git.
