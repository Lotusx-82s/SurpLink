import React from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import About from "./pages/About";
import HowItWorks from "./pages/HowItWorks";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import Register from "./pages/Register";
import DiscoverRecipients from "./pages/DiscoverRecipients";
import Analytics from "./pages/Analytics";
import Leaderboard from "./pages/Leaderboard";
import DonorDashboard from "./pages/donor/DonorDashboard";
import AddFood from "./pages/donor/AddFood";
import MyDonations from "./pages/donor/MyDonations";
import RecipientDashboard from "./pages/recipient/RecipientDashboard";
import DiscoverFood from "./pages/recipient/DiscoverFood";
import MyClaims from "./pages/recipient/MyClaims";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Notifications from "./pages/Notifications";
import VolunteerDashboard from "./pages/volunteer/VolunteerDashboard";
import VolunteerAssignment from "./pages/volunteer/VolunteerAssignment";
import VolunteerHistory from "./pages/volunteer/VolunteerHistory";
import VolunteerProfile from "./pages/volunteer/VolunteerProfile";
import QRVerification from "./pages/QRVerification";
import NotFound from "./pages/NotFound";
import OfflineBanner from "./components/OfflineBanner";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { useRealtimeSync } from "./hooks/useRealtimeSync";

function RealtimeSyncManager() {
  useRealtimeSync();
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <OfflineBanner />
      <RealtimeSyncManager />
      <div className="flex flex-col min-h-screen">
        <Navbar />
        <main className="flex-grow">
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/recipients" element={<DiscoverRecipients />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/leaderboard" element={<Leaderboard />} />

            {/* Donor routes - Protected (DONOR only) */}
            <Route
              path="/donor/dashboard"
              element={
                <ProtectedRoute allowedRoles={["DONOR"]}>
                  <DonorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/donor/add-food"
              element={
                <ProtectedRoute allowedRoles={["DONOR"]}>
                  <AddFood />
                </ProtectedRoute>
              }
            />
            <Route
              path="/donor/donations"
              element={
                <ProtectedRoute allowedRoles={["DONOR"]}>
                  <MyDonations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/donor/recipients"
              element={
                <ProtectedRoute allowedRoles={["DONOR"]}>
                  <DiscoverRecipients />
                </ProtectedRoute>
              }
            />

            {/* Recipient routes - Protected (RECIPIENT only) */}
            <Route
              path="/recipient/dashboard"
              element={
                <ProtectedRoute allowedRoles={["RECIPIENT"]}>
                  <RecipientDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recipient/discover"
              element={
                <ProtectedRoute allowedRoles={["RECIPIENT"]}>
                  <DiscoverFood />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recipient/claims"
              element={
                <ProtectedRoute allowedRoles={["RECIPIENT"]}>
                  <MyClaims />
                </ProtectedRoute>
              }
            />

            {/* Volunteer routes - Protected (VOLUNTEER only) */}
            <Route
              path="/volunteer/dashboard"
              element={
                <ProtectedRoute allowedRoles={["VOLUNTEER"]}>
                  <VolunteerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/volunteer/assignment/:id"
              element={
                <ProtectedRoute allowedRoles={["VOLUNTEER"]}>
                  <VolunteerAssignment />
                </ProtectedRoute>
              }
            />
            <Route
              path="/volunteer/history"
              element={
                <ProtectedRoute allowedRoles={["VOLUNTEER"]}>
                  <VolunteerHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/volunteer/profile"
              element={
                <ProtectedRoute allowedRoles={["VOLUNTEER"]}>
                  <VolunteerProfile />
                </ProtectedRoute>
              }
            />

            {/* Admin routes - Protected (ADMIN only) */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={["ADMIN"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={["ADMIN"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={["ADMIN"]}>
                  <Analytics />
                </ProtectedRoute>
              }
            />

            {/* Authenticated user notifications */}
            <Route
              path="/notifications"
              element={
                <ProtectedRoute allowedRoles={["DONOR", "RECIPIENT", "VOLUNTEER", "ADMIN"]}>
                  <Notifications />
                </ProtectedRoute>
              }
            />

            {/* QR Collection Authentication & Review Flow */}
            <Route path="/qr/verify" element={<QRVerification />} />
            <Route path="/qr/verify/:token" element={<QRVerification />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </AuthProvider>
  );
}
