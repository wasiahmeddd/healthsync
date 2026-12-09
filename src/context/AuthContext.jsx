import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi, resetToSeedData } from '../api';

const AuthContext = createContext();

const USER_STORAGE_KEY = 'healthsync_auth_user';
const TOKEN_STORAGE_KEY = 'healthsync_auth_token';

const isTokenValid = (token) => {
  if (!token || typeof token !== 'string' || !token.startsWith('hs.jwt.')) {
    return false;
  }
  try {
    const parts = token.split('.');
    if (parts.length < 4) return false;
    const decoded = JSON.parse(atob(parts[2]));
    if (!decoded?.sub || !decoded?.role) return false;
    if (decoded.exp && Date.now() > decoded.exp) return false;
    return true;
  } catch {
    return false;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => {
    try {
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      return isTokenValid(storedToken) ? storedToken : null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState(() => {
    try {
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!isTokenValid(storedToken)) {
        localStorage.removeItem(USER_STORAGE_KEY);
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        return null;
      }
      const storedUser = localStorage.getItem(USER_STORAGE_KEY);
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  const [demoPersonas, setDemoPersonas] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    authApi.getDemoPersonas().then(setDemoPersonas);
  }, []);

  const persistSession = (authUser, authToken) => {
    setUser(authUser);
    setToken(authToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(authUser));
    localStorage.setItem(TOKEN_STORAGE_KEY, authToken);
  };

  const loginWithPersona = (persona) => {
    let authUser = null;
    if (persona.role === 'PATIENT') {
      authUser = {
        id: 'USR-PAT-01',
        name: persona.name,
        email: persona.email,
        role: 'PATIENT',
        patientId: persona.id,
        avatar: persona.avatar,
      };
    } else if (persona.role === 'DOCTOR') {
      authUser = {
        id: persona.id === 'DOC-04' ? 'USR-DOC-04' : 'USR-DOC-01',
        name: persona.name,
        email: persona.email,
        role: 'DOCTOR',
        doctorId: persona.id,
        hospitalId: persona.id === 'DOC-04' ? 'HOSP-02' : 'HOSP-01',
        hospitalName:
          persona.id === 'DOC-04'
            ? 'BMSCE Healthcare & Research'
            : 'Apollo Multispeciality Hospital',
        specialization: persona.title,
        avatar: persona.avatar,
      };
    } else if (persona.role === 'HOSPITAL') {
      authUser = {
        id: 'USR-REC-01',
        name: persona.name,
        email: persona.email,
        role: 'HOSPITAL',
        hospitalId: 'HOSP-02',
        hospitalName: 'BMSCE Healthcare & Research',
        title: 'Front Desk Administrator',
        avatar: persona.avatar,
      };
    } else if (persona.role === 'PHARMACIST') {
      authUser = {
        id: 'USR-PHARM-01',
        name: persona.name,
        email: persona.email,
        role: 'PHARMACIST',
        pharmacistId: 'PHARM-01',
        hospitalId: 'HOSP-01',
        hospitalName: 'Apollo Main Pharmacy',
        counter: 'Counter 1 - FastTrack',
        avatar: persona.avatar,
      };
    }

    if (authUser) {
      const issuedToken = authApi.issuePersonaToken(authUser);
      persistSession(authUser, issuedToken);
    }
    return authUser;
  };

  const login = async (email, password, role) => {
    setLoading(true);
    try {
      const res = await authApi.login(email, password, role);
      persistSession(res.user, res.token);
      return res.user;
    } finally {
      setLoading(false);
    }
  };

  const signup = async (payload, autoLogin = true) => {
    setLoading(true);
    try {
      const res = await authApi.signup(payload);
      if (autoLogin) {
        persistSession(res.user, res.token);
      }
      return res;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem('medilink_auth_user');
  };

  const resetAllData = () => {
    resetToSeedData();
    logout();
    window.location.href = '/login';
  };

  const isAuthenticated = Boolean(user && token && isTokenValid(token));

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role: user?.role || null,
        isAuthenticated,
        loading,
        demoPersonas,
        login,
        signup,
        loginWithPersona,
        logout,
        resetAllData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
