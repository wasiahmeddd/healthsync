import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { useMockData } from '../../mock';
import {
  Activity, Building2, Stethoscope, User, Pill,
  ArrowRight, ArrowLeft, Eye, EyeOff, Lock, Mail, Phone,
  Calendar, Hash, Sparkles, RefreshCw, ShieldCheck, KeyRound
} from 'lucide-react';

// ── Role + tab definitions ──────────────────────────────────────────────────
const ROLES = [
  { id: 'PATIENT',    label: 'Patient',      Icon: User,        basePath: '/patient',    portalHome: '/patient/dashboard',  accent: 'teal' },
  { id: 'DOCTOR',     label: 'Doctor',       Icon: Stethoscope, basePath: '/doctor',     portalHome: '/doctor/queue',       accent: 'emerald' },
  { id: 'HOSPITAL',   label: 'Hospital',     Icon: Building2,   basePath: '/hospital',   portalHome: '/hospital/overview',  accent: 'blue' },
  { id: 'PHARMACIST', label: 'Pharmacist',   Icon: Pill,        basePath: '/pharmacist', portalHome: '/pharmacist/queue',   accent: 'amber' },
];

const TABS = [
  { id: 'login',  label: 'Login' },
  { id: 'signup', label: 'Sign Up' },
];

const ROLE_META = {
  PATIENT: {
    title: 'Patient Portal',
    subtitle: 'Access your unified health profile, prescriptions, and privacy consent center.',
    badgeCls: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  },
  DOCTOR: {
    title: 'Doctor Portal',
    subtitle: 'View consented patient records, manage consultations, and dispatch e-prescriptions.',
    badgeCls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  HOSPITAL: {
    title: 'Hospital Admin Portal',
    subtitle: 'Manage patient registrations, QR identifiers, appointments, and clinical staff.',
    badgeCls: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  },
  PHARMACIST: {
    title: 'Pharmacist Portal',
    subtitle: 'Process live incoming prescriptions, issue pickup tokens, and track inventory.',
    badgeCls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
};

// ── Animated segmented control ──────────────────────────────────────────────
const SegmentedControl = ({ options, value, onChange, size = 'lg' }) => {
  const containerRef = useRef(null);
  const [pillStyle, setPillStyle] = useState({ left: 2, width: 0 });

  useEffect(() => {
    if (!containerRef.current) return;
    const idx = options.findIndex(o => o.id === value);
    const items = containerRef.current.querySelectorAll('[data-seg]');
    if (items[idx]) {
      setPillStyle({ left: items[idx].offsetLeft, width: items[idx].offsetWidth });
    }
  }, [value, options]);

  return (
    <div ref={containerRef} className="relative flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
      <div
        className="absolute top-1 bottom-1 rounded-lg bg-white dark:bg-slate-700 shadow-sm transition-all duration-200 ease-out pointer-events-none"
        style={{ left: pillStyle.left, width: pillStyle.width }}
      />
      {options.map(opt => {
        const Icon = opt.Icon;
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            data-seg
            onClick={() => onChange(opt.id)}
            className={`relative z-10 flex-1 flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors duration-200
              ${size === 'lg' ? 'py-2.5 px-2 text-xs' : 'py-1.5 px-4 text-xs'}
              ${active ? 'text-teal-700 dark:text-teal-300' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          >
            {Icon && <Icon className={size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};

// ── Generic field ───────────────────────────────────────────────────────────
const Field = ({ label, type = 'text', value, onChange, placeholder, icon: Icon, required }) => {
  const [showPw, setShowPw] = useState(false);
  const isPw = type === 'password';
  return (
    <div>
      {label && (
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
          {label}{required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && <Icon className="w-4 h-4 absolute left-3 top-3 text-slate-400 pointer-events-none" />}
        <input
          type={isPw && showPw ? 'text' : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500
            ${Icon ? 'pl-10' : 'pl-4'} ${isPw ? 'pr-10' : 'pr-4'}`}
        />
        {isPw && (
          <button
            type="button"
            onClick={() => setShowPw(s => !s)}
            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            tabIndex={-1}
          >
            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
};

// ── Main Page (Supports both unified /login,/signup and dedicated /<role>/login,/signup) ──
export const LoginPage = ({ fixedRole = null, defaultTab = 'login' }) => {
  const { user, isAuthenticated, demoPersonas, loginWithPersona, login, signup, logout, resetAllData } = useAuth();
  const { addToast } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isMock = useMockData();

  const rawRole = fixedRole || searchParams.get('role')?.toUpperCase() || 'PATIENT';
  const rawTab = defaultTab || searchParams.get('tab') || 'login';

  const [selectedRole, setSelectedRole] = useState(
    ROLES.find(r => r.id === rawRole) ? rawRole : 'PATIENT'
  );
  const [activeTab, setActiveTab] = useState(
    TABS.find(t => t.id === rawTab) ? rawTab : 'login'
  );
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    dob: '',
    bloodGroup: 'O+',
    password: '',
    confirmPassword: '',
    licenseNumber: '',
    hospitalName: '',
    registrationNumber: '',
  });
  const upd = field => e => setForm(p => ({ ...p, [field]: e.target.value }));

  // Sync component state when route changes (e.g. /doctor/login -> /doctor/signup or /patient/login)
  useEffect(() => {
    const nextRole = fixedRole || searchParams.get('role')?.toUpperCase() || 'PATIENT';
    if (ROLES.find(r => r.id === nextRole)) {
      setSelectedRole(nextRole);
    }
    const nextTab = defaultTab || searchParams.get('tab') || 'login';
    if (TABS.find(t => t.id === nextTab)) {
      setActiveTab(nextTab);
    }
  }, [fixedRole, defaultTab, searchParams]);

  const roleConfig = ROLES.find(r => r.id === selectedRole) || ROLES[0];
  const roleMeta = ROLE_META[selectedRole] || ROLE_META.PATIENT;
  const RoleIcon = roleConfig.Icon;

  const handleRoleChange = (nextRole) => {
    setSelectedRole(nextRole);
    if (!fixedRole) {
      setSearchParams({ role: nextRole.toLowerCase(), tab: activeTab });
    }
  };

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    if (fixedRole) {
      navigate(`${roleConfig.basePath}/${nextTab}`, { replace: true });
    } else {
      const base = nextTab === 'signup' ? '/signup' : '/login';
      navigate(`${base}?role=${selectedRole.toLowerCase()}`, { replace: true });
    }
  };

  const getPostAuthDestination = (targetRole) => {
    const cfg = ROLES.find(r => r.id === targetRole);
    const fromPath = location.state?.from?.pathname;
    if (fromPath && cfg && fromPath.startsWith(cfg.basePath)) {
      return fromPath;
    }
    return cfg?.portalHome || '/';
  };

  const handlePersonaSelect = (persona) => {
    loginWithPersona(persona);
    addToast(`Signed in as ${persona.name} (${persona.role})`, 'success');
    navigate(persona.portalPath);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!form.email.trim()) {
      addToast('Please enter your email address', 'warning');
      return;
    }
    if (!form.password.trim()) {
      addToast('Please enter your password', 'warning');
      return;
    }

    setLoading(true);
    try {
      const authedUser = await login(form.email, form.password, selectedRole);
      addToast(`Welcome back, ${authedUser.name}!`, 'success');
      navigate(getPostAuthDestination(authedUser.role), { replace: true });
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.password) {
      addToast('Please fill all required fields', 'warning');
      return;
    }
    if (form.password.length < 6) {
      addToast('Password must be at least 6 characters', 'warning');
      return;
    }
    if (form.password !== form.confirmPassword) {
      addToast('Passwords do not match', 'error');
      return;
    }

    setLoading(true);
    try {
      await signup(
        {
          role: selectedRole,
          name: form.name,
          email: form.email,
          phone: form.phone,
          dob: form.dob,
          bloodGroup: form.bloodGroup,
          password: form.password,
          licenseNumber: form.licenseNumber,
          hospitalName: form.hospitalName,
          registrationNumber: form.registrationNumber,
        },
        false // Create account and prompt explicit sign-in to verify credentials
      );
      addToast(`${roleConfig.label} account created! Please log in with your credentials.`, 'success');
      setForm(p => ({ ...p, password: '', confirmPassword: '' }));
      handleTabChange('login');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const visiblePersonas = fixedRole
    ? demoPersonas.filter(p => p.role === fixedRole)
    : demoPersonas;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-teal-50/20 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col justify-center py-10 px-4">

      {/* Top Return Navigation */}
      <div className="mx-auto w-full max-w-4xl mb-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>

        {fixedRole && (
          <Link
            to="/login"
            className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
          >
            Switch Portal Role &rarr;
          </Link>
        )}
      </div>

      {/* Brand */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/80 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-semibold mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          Protected Healthcare Access • Authentication Required
        </div>
        <div className="flex items-center justify-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-xl shadow-teal-500/20">
            <Activity className="w-6 h-6" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Health<span className="text-teal-600 dark:text-teal-400">Sync</span>
          </h1>
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto">
          {fixedRole ? roleMeta.subtitle : 'One unified patient record connecting hospitals, doctors, patients, and pharmacists.'}
        </p>
      </div>

      {/* Already authenticated notice */}
      {isAuthenticated && user && (
        <div className="mx-auto w-full max-w-4xl mb-5 bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <img src={user.avatar} alt={user.name} className="w-9 h-9 rounded-xl object-cover" />
            <div className="text-xs">
              <p className="font-bold text-slate-900 dark:text-white">
                Signed in as {user.name} ({user.role})
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Your session is active. Continue to your portal or sign out to switch accounts.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(ROLES.find(r => r.id === user.role)?.portalHome || '/')}
              className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition"
            >
              Open My Portal
            </button>
            <button
              type="button"
              onClick={() => { logout(); addToast('Signed out securely', 'info'); }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Logout
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* ── LEFT: Auth Card ── */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8">

          {/* Portal Header when accessed on dedicated /<role>/login or /<role>/signup */}
          {fixedRole ? (
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${roleMeta.badgeCls}`}>
                  <RoleIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-extrabold text-slate-900 dark:text-white text-base">
                    {roleMeta.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeTab === 'login' ? 'Sign in with verified role credentials' : `Register a new ${roleConfig.label.toLowerCase()} account`}
                  </p>
                </div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${roleMeta.badgeCls}`}>
                {selectedRole}
              </span>
            </div>
          ) : (
            <div className="mb-4">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
                {activeTab === 'login' ? 'Login as' : 'Sign up as'}
              </p>
              <SegmentedControl options={ROLES} value={selectedRole} onChange={handleRoleChange} size="lg" />
            </div>
          )}

          {/* Login / Sign Up Toggle */}
          <div className="mb-6">
            <SegmentedControl options={TABS} value={activeTab} onChange={handleTabChange} size="sm" />
          </div>

          {/* Login Form */}
          {activeTab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <Field
                label="Email Address"
                type="email"
                value={form.email}
                onChange={upd('email')}
                placeholder="your@email.com"
                icon={Mail}
                required
              />
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Password<span className="text-rose-500 ml-0.5">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">Demo pw: password123</span>
                </div>
                <Field
                  type="password"
                  value={form.password}
                  onChange={upd('password')}
                  placeholder="Enter your password"
                  icon={Lock}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition disabled:opacity-60"
              >
                {loading ? 'Verifying Credentials…' : `Login to ${roleConfig.label} Portal`}
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-xs text-center text-slate-400 pt-1">
                New to {roleConfig.label} Portal?{' '}
                <button
                  type="button"
                  onClick={() => handleTabChange('signup')}
                  className="text-teal-600 dark:text-teal-400 font-semibold hover:underline"
                >
                  Create an account
                </button>
              </p>
            </form>
          ) : (
            /* Sign Up Form */
            <form onSubmit={handleSignup} className="space-y-4">
              <Field
                label="Full Name"
                value={form.name}
                onChange={upd('name')}
                placeholder="Your full name"
                icon={User}
                required
              />
              <Field
                label="Email Address"
                type="email"
                value={form.email}
                onChange={upd('email')}
                placeholder="your@email.com"
                icon={Mail}
                required
              />
              {selectedRole === 'PATIENT' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Field label="Phone" value={form.phone} onChange={upd('phone')} placeholder="+91 9876543210" icon={Phone} />
                  <Field label="Date of Birth" type="date" value={form.dob} onChange={upd('dob')} icon={Calendar} />
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Blood Group
                    </label>
                    <select
                      value={form.bloodGroup}
                      onChange={upd('bloodGroup')}
                      className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              {(selectedRole === 'DOCTOR' || selectedRole === 'PHARMACIST') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field
                    label="License Number"
                    value={form.licenseNumber}
                    onChange={upd('licenseNumber')}
                    placeholder={selectedRole === 'DOCTOR' ? 'e.g. KMC-48291' : 'e.g. PH-KAR-8831'}
                    icon={Hash}
                    required
                  />
                  <Field
                    label="Hospital Name"
                    value={form.hospitalName}
                    onChange={upd('hospitalName')}
                    placeholder="Affiliated hospital"
                    icon={Building2}
                    required
                  />
                </div>
              )}
              {selectedRole === 'HOSPITAL' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field
                    label="Registration Number"
                    value={form.registrationNumber}
                    onChange={upd('registrationNumber')}
                    placeholder="e.g. KAR-HOSP-2026"
                    icon={Hash}
                    required
                  />
                  <Field
                    label="Hospital Name"
                    value={form.hospitalName}
                    onChange={upd('hospitalName')}
                    placeholder="Hospital / Clinic name"
                    icon={Building2}
                  />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field
                  label="Password"
                  type="password"
                  value={form.password}
                  onChange={upd('password')}
                  placeholder="Min. 6 characters"
                  icon={Lock}
                  required
                />
                <Field
                  label="Confirm Password"
                  type="password"
                  value={form.confirmPassword}
                  onChange={upd('confirmPassword')}
                  placeholder="Re-enter password"
                  icon={Lock}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition disabled:opacity-60"
              >
                {loading ? 'Creating Secure Account…' : `Sign Up as ${roleConfig.label}`}
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-xs text-center text-slate-400 pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => handleTabChange('login')}
                  className="text-teal-600 dark:text-teal-400 font-semibold hover:underline"
                >
                  Log in
                </button>
              </p>
            </form>
          )}
        </div>

        {/* ── RIGHT: Demo Switcher (only when mock ON) or Security Info ── */}
        <div className="lg:col-span-5">
          {isMock ? (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 h-full flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-teal-500" />
                    {fixedRole ? `${roleConfig.label} Quick Login` : 'Demo Personas'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Click to authenticate or test with pw: <code className="font-mono text-teal-600 dark:text-teal-400">password123</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Reset all data to initial seed state?')) {
                      resetAllData();
                      addToast('Data reset to initial seed', 'info');
                    }
                  }}
                  className="flex items-center gap-1 text-xs text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 transition"
                >
                  <RefreshCw className="w-3 h-3" /> Reset
                </button>
              </div>

              <div className="space-y-2 flex-1">
                {visiblePersonas.map((persona, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handlePersonaSelect(persona)}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 hover:border-teal-500 hover:bg-white dark:hover:bg-slate-800 flex items-center gap-3 text-left transition group"
                  >
                    <img
                      src={persona.avatar}
                      alt={persona.name}
                      className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                          {persona.name}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 font-bold">
                          {persona.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{persona.email}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-500 flex-shrink-0" />
                  </button>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <KeyRound className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
                  <span>All routes are protected — cross-role URLs redirect to 403 Unauthorized.</span>
                </div>
                {fixedRole && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ROLES.filter(r => r.id !== fixedRole).map(r => (
                      <Link
                        key={r.id}
                        to={`${r.basePath}/login`}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-400 font-semibold transition"
                      >
                        {r.label} Login
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 text-center flex flex-col items-center justify-center gap-5 h-full min-h-[300px]">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center">
                <ShieldCheck className="w-7 h-7 text-teal-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base mb-2">Role-Protected Access</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs">
                  Every HealthSync portal is isolated by role and token verification.
                  Unauthorized access is blocked automatically.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-700 dark:text-teal-300 text-left w-full space-y-1">
                <p>✓ Route-level JWT session guard</p>
                <p>✓ Role isolation & 403 enforcement</p>
                <p>✓ Consent-based patient data privacy</p>
                <p>✓ Full immutable audit trail</p>
              </div>
            </div>
          )}
        </div>

      </div>

      <p className="text-center text-xs text-slate-400 mt-8">
        HealthSync Security v2.0 • Role-Isolated Route Guards & Consent Privacy • BMSCE FSD 2026
      </p>
    </div>
  );
};
