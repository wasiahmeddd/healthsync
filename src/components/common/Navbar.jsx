import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { ThemeToggle } from './ThemeToggle';
import {
  Activity,
  Building2,
  Stethoscope,
  User,
  Pill,
  Bell,
  LogOut,
  ShieldCheck,
  Settings
} from 'lucide-react';

const PORTAL_CONFIG = {
  HOSPITAL: {
    label: 'Hospital Admin Portal',
    home: '/hospital/overview',
    login: '/hospital/login',
    Icon: Building2,
    badgeCls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  },
  DOCTOR: {
    label: 'Doctor Clinical Portal',
    home: '/doctor/queue',
    login: '/doctor/login',
    Icon: Stethoscope,
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  PATIENT: {
    label: 'Patient Sovereign Portal',
    home: '/patient/dashboard',
    login: '/patient/login',
    Icon: User,
    badgeCls: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
  },
  PHARMACIST: {
    label: 'Pharmacist Dispensary Portal',
    home: '/pharmacist/queue',
    login: '/pharmacist/login',
    Icon: Pill,
    badgeCls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
};

export const Navbar = () => {
  const { role, logout } = useAuth();
  const { unreadCount, addToast } = useNotification();
  const navigate = useNavigate();

  const portal = PORTAL_CONFIG[role] || {
    label: 'HealthSync Portal',
    home: '/',
    login: '/login',
    Icon: Activity,
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };
  const PortalIcon = portal.Icon;

  const handleLogout = () => {
    const targetLogin = portal.login;
    logout();
    addToast('Logged out securely', 'info');
    navigate(targetLogin, { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">

        {/* Brand linking strictly to current user's portal */}
        <Link to={portal.home} className="flex items-center gap-2.5 flex-shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-teal-500/20 group-hover:scale-105 transition-transform">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white flex items-center gap-1">
              Health<span className="text-teal-600 dark:text-teal-400">Sync</span>
            </span>
            <span className="text-[10px] block -mt-1 font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-widest">
              Secured Session
            </span>
          </div>
        </Link>

        {/* Active Role Isolation Pill (no cross-portal bypass) */}
        <div className={`hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-bold ${portal.badgeCls}`}>
          <PortalIcon className="w-3.5 h-3.5" />
          <span>{portal.label}</span>
          <span className="inline-flex items-center gap-1 pl-2 ml-1 border-l border-current/20 text-[10px] opacity-80">
            <ShieldCheck className="w-3 h-3" /> Role Locked
          </span>
        </div>

        {/* Right Global Actions: Notifications, Dark Mode, Settings, Logout */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            to="/notifications"
            title="Notifications"
            className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <ThemeToggle />

          <Link
            to="/settings"
            title="Settings"
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Settings className="w-4 h-4" />
          </Link>

          <button
            onClick={handleLogout}
            title="Sign out"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>

      </div>
    </header>
  );
};
