import React, { useContext } from "react";
import { Link, NavLink } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import Logo from "./Logo";
import NotificationsDropdown from "./NotificationsDropdown";

/**
 * Navbar matching the visual style:
 * - Brand on left
 * - Navigation links (How It Works, Recipients, Analytics, About, Contact)
 * - Right action buttons: Sign In + Get Started -> or Notifications + User info + Sign Out
 */
export default function Navbar() {
  const { user, logout } = useContext(AuthContext);

  const commonLinks = [
    { to: "/how-it-works", label: "How It Works" },
    { to: "/recipients", label: "Recipients" },
    { to: "/leaderboard", label: "Leaderboard" },
    { to: "/analytics", label: "Analytics" },
    { to: "/about", label: "About" },
    { to: "/contact", label: "Contact" },
  ];

  const roleKey = user?.role ? user.role.toLowerCase() : null;

  const roleLinks = {
    donor: [
      { to: "/donor/dashboard", label: "Dashboard" },
      { to: "/donor/add-food", label: "List Surplus Food" },
      { to: "/donor/donations", label: "My Listings" },
      { to: "/recipients", label: "Recipients" },
    ],
    recipient: [
      { to: "/recipient/dashboard", label: "Dashboard" },
      { to: "/recipient/discover", label: "Discover Food" },
      { to: "/recipient/claims", label: "My Claims" },
    ],
    volunteer: [
      { to: "/volunteer/dashboard", label: "Dashboard" },
      { to: "/volunteer/history", label: "History" },
      { to: "/volunteer/profile", label: "Profile" },
    ],
    admin: [
      { to: "/admin/dashboard", label: "Dashboard" },
      { to: "/admin/users", label: "Users" },
      { to: "/analytics", label: "Analytics" },
    ],
  };

  return (
    <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-18 sm:h-20">
        {/* Left: Brand Logo */}
        <Link to="/" className="flex items-center flex-shrink-0" aria-label="FoodLink Home">
          <Logo size="md" />
        </Link>

        {/* Center: Public / Role Navigation Links */}
        <div className="hidden lg:flex items-center space-x-6 xl:space-x-8">
          {!user && (
            <NavLink
              to="/"
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? "text-[#047857]" : "text-gray-600 hover:text-gray-900"
                }`
              }
            >
              Home
            </NavLink>
          )}

          {commonLinks.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? "text-[#047857]" : "text-gray-600 hover:text-gray-900"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}

          {roleKey && roleLinks[roleKey] && (
            <div className="flex items-center space-x-5 pl-4 border-l border-gray-200">
              {roleLinks[roleKey].map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className={({ isActive }) =>
                    `text-sm font-medium transition-colors ${
                      isActive ? "text-[#047857] font-semibold" : "text-gray-600 hover:text-gray-900"
                    }`
                  }
                >
                  {l.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>

        {/* Right: Auth & Notifications */}
        <div className="flex items-center space-x-3 sm:space-x-4">
          {!user ? (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-gray-700 hover:text-gray-900 px-2 py-1 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 bg-[#047857] hover:bg-[#065F46] text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
              >
                <span>Get Started</span>
                <span className="text-base leading-none">&rarr;</span>
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3">
              <NotificationsDropdown />

              <span className="text-xs text-gray-600 bg-gray-50 px-3 py-1.5 rounded-md border border-gray-200 hidden md:inline-block max-w-[200px] truncate">
                {user.email}
              </span>
              <button
                onClick={logout}
                className="text-sm font-medium text-gray-700 hover:text-gray-900 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
