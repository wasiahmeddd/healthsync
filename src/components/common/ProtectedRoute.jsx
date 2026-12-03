import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const resolveLoginRoute = (pathname, explicitLoginPath) => {
  if (explicitLoginPath) return explicitLoginPath;
  if (pathname.startsWith('/hospital')) return '/hospital/login';
  if (pathname.startsWith('/doctor')) return '/doctor/login';
  if (pathname.startsWith('/patient')) return '/patient/login';
  if (pathname.startsWith('/pharmacist') || pathname.startsWith('/pharmacy')) return '/pharmacist/login';
  return '/login';
};

/**
 * Strict Route Guard:
 * 1. Unauthenticated visitors are redirected to the matching portal login route.
 * 2. Authenticated users with a mismatched role are redirected to /unauthorized (403).
 */
export const ProtectedRoute = ({ children, allowedRoles = null, loginPath = null }) => {
  const { user, role, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    const targetLogin = resolveLoginRoute(location.pathname, loginPath);
    return <Navigate to={targetLogin} state={{ from: location }} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to="/unauthorized" state={{ attemptedPath: location.pathname }} replace />;
  }

  return children;
};
