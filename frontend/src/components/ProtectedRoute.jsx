import React, { useContext } from 'react';
import PropTypes from 'prop-types';
import { Navigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import LoadingState from './LoadingState';

/**
 * ProtectedRoute:
 * - Checks if the user is authenticated.
 * - Checks if the user's server-verified role is within allowedRoles.
 * - Prevents unauthorized role access (e.g. Donor accessing Admin or Recipient routes).
 */
export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, loading, getRoleDashboard } = useContext(AuthContext);
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <LoadingState message="Verifying authorization..." />
      </div>
    );
  }

  // Not logged in -> redirect to login with return path
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If specific roles are required, check server-assigned role
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    // User does not have access to this role's routes -> redirect to their designated dashboard
    const userHome = getRoleDashboard(user.role);
    return <Navigate to={userHome} replace />;
  }

  return children;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  allowedRoles: PropTypes.arrayOf(PropTypes.string),
};
