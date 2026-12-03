import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShieldX, ArrowLeft, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const UnauthorizedPage = () => {
  const { role, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const homeMap = {
    HOSPITAL:   '/hospital/overview',
    DOCTOR:     '/doctor/queue',
    PATIENT:    '/patient/dashboard',
    PHARMACIST: '/pharmacist/queue',
  };
  const home = (isAuthenticated && homeMap[role]) || '/login';
  const attemptedPath = location.state?.attemptedPath;

  const handleSwitchAccount = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 rounded-3xl bg-rose-100 dark:bg-rose-950/60 flex items-center justify-center mx-auto mb-6">
          <ShieldX className="w-9 h-9 text-rose-500" />
        </div>
        <h1 className="text-5xl font-extrabold text-slate-900 dark:text-white mb-2">403</h1>
        <p className="font-semibold text-slate-700 dark:text-slate-300 mb-2">Access Denied — Unauthorized Route</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
          {attemptedPath ? (
            <>You do not have permission to access <code className="font-mono text-rose-600 dark:text-rose-400">{attemptedPath}</code>. </>
          ) : null}
          Each portal is strictly role-restricted and protected against cross-portal access.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to={home}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm transition"
          >
            <ArrowLeft className="w-4 h-4" /> {isAuthenticated ? 'Back to My Portal' : 'Go to Login'}
          </Link>

          {isAuthenticated && (
            <button
              onClick={handleSwitchAccount}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm transition"
            >
              <LogOut className="w-4 h-4" /> Logout & Switch Account
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
