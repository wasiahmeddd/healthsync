// ==============================================================================
// Authentication, Registration & Persona API Layer
// Strict credential validation, per-role enforcement, and persistent signup
// ==============================================================================

import { getStoredData, setStoredData, delay } from './storage';

const DEFAULT_DEMO_PASSWORD = 'password123';

// Deterministic lightweight hash for client-side credential storage
const hashPassword = (password = '') => {
  let hash = 2166136261;
  const str = String(password);
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `hs_${(hash >>> 0).toString(16)}`;
};

const verifyStoredPassword = (record, rawPassword) => {
  if (!rawPassword || !String(rawPassword).trim()) return false;
  if (record?.passwordHash) {
    return record.passwordHash === hashPassword(rawPassword);
  }
  // Seeded demo accounts use DEFAULT_DEMO_PASSWORD
  return rawPassword === DEFAULT_DEMO_PASSWORD;
};

const buildSessionToken = (user) => {
  const payload = btoa(
    JSON.stringify({
      sub: user.id,
      role: user.role,
      email: user.email,
      iat: Date.now(),
      exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    })
  );
  return `hs.jwt.${payload}.${Math.random().toString(36).slice(2, 10)}`;
};

const findAccountByEmail = (data, cleanEmail) => {
  const patient = data.patients?.find((p) => p.email?.toLowerCase() === cleanEmail);
  if (patient) {
    return {
      role: 'PATIENT',
      record: patient,
      user: {
        id: patient.userId || patient.id,
        name: patient.name,
        email: patient.email,
        role: 'PATIENT',
        patientId: patient.id,
        avatar:
          patient.avatar ||
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      },
    };
  }

  const doctor = data.doctors?.find((d) => d.email?.toLowerCase() === cleanEmail);
  if (doctor) {
    return {
      role: 'DOCTOR',
      record: doctor,
      user: {
        id: doctor.userId || doctor.id,
        name: doctor.name,
        email: doctor.email,
        role: 'DOCTOR',
        doctorId: doctor.id,
        hospitalId: doctor.hospitalId,
        hospitalName: doctor.hospitalName,
        specialization: doctor.specialization,
        avatar:
          doctor.avatar ||
          'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&auto=format&fit=crop&q=80',
      },
    };
  }

  const pharmacist = data.pharmacists?.find((ph) => ph.email?.toLowerCase() === cleanEmail);
  if (pharmacist) {
    return {
      role: 'PHARMACIST',
      record: pharmacist,
      user: {
        id: pharmacist.userId || pharmacist.id,
        name: pharmacist.name,
        email: pharmacist.email,
        role: 'PHARMACIST',
        pharmacistId: pharmacist.id,
        hospitalId: pharmacist.hospitalId,
        hospitalName: pharmacist.hospitalName,
        counter: pharmacist.counter,
        avatar:
          pharmacist.avatar ||
          'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=150&auto=format&fit=crop&q=80',
      },
    };
  }

  const receptionist = data.receptionists?.find((r) => r.email?.toLowerCase() === cleanEmail);
  if (receptionist) {
    return {
      role: 'HOSPITAL',
      record: receptionist,
      user: {
        id: receptionist.userId || receptionist.id,
        name: receptionist.name,
        email: receptionist.email,
        role: 'HOSPITAL',
        hospitalId: receptionist.hospitalId,
        hospitalName: receptionist.hospitalName,
        title: receptionist.role || 'Front Desk Administrator',
        avatar:
          receptionist.avatar ||
          'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      },
    };
  }

  return null;
};

export const authApi = {
  // Pre-configured demo personas for quick sign-in ONLY from the login page
  getDemoPersonas: async () => {
    await delay(50);
    return [
      {
        role: 'PATIENT',
        name: 'Rahul Verma',
        id: 'ML-PAT-1001',
        email: 'rahul@gmail.com',
        title: 'Patient (Type 2 Diabetes, HTN)',
        avatar:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        badge: 'Patient Portal',
        portalPath: '/patient/dashboard',
      },
      {
        role: 'DOCTOR',
        name: 'Dr. Priya Sharma',
        id: 'DOC-01',
        email: 'dr.priya@healthsync.com',
        title: 'Chief Cardiologist (Apollo Hospital)',
        avatar:
          'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&auto=format&fit=crop&q=80',
        badge: 'Doctor Portal',
        portalPath: '/doctor/queue',
      },
      {
        role: 'DOCTOR',
        name: 'Dr. Arjun Menon',
        id: 'DOC-04',
        email: 'dr.arjun@healthsync.com',
        title: 'Consultant Surgeon (Second Opinion Requester)',
        avatar:
          'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=150&auto=format&fit=crop&q=80',
        badge: 'Second Opinion Doctor',
        portalPath: '/doctor/second-opinion',
      },
      {
        role: 'HOSPITAL',
        name: 'Anita Desai',
        id: 'REC-01',
        email: 'reception@bmsce.edu',
        title: 'Hospital Receptionist (BMSCE Healthcare)',
        avatar:
          'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
        badge: 'Hospital Admin Portal',
        portalPath: '/hospital/overview',
      },
      {
        role: 'PHARMACIST',
        name: 'Suresh Gupta, R.Ph.',
        id: 'PHARM-01',
        email: 'pharmacy.apollo@healthsync.com',
        title: 'Lead Pharmacist (Apollo Dispensary)',
        avatar:
          'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=150&auto=format&fit=crop&q=80',
        badge: 'Pharmacy Portal',
        portalPath: '/pharmacist/queue',
      },
    ];
  },

  login: async (email, password, requestedRole = null) => {
    await delay(150);
    const data = getStoredData();
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanEmail) {
      throw new Error('Please enter your email address.');
    }
    if (!password || !String(password).trim()) {
      throw new Error('Please enter your password.');
    }

    const match = findAccountByEmail(data, cleanEmail);
    if (!match) {
      throw new Error('Invalid email or password. No account found with this email.');
    }

    // Strict role guard: prevent logging into e.g. Doctor portal with a Patient account
    if (requestedRole && match.role !== requestedRole.toUpperCase()) {
      const portalMap = {
        PATIENT: '/patient/login',
        DOCTOR: '/doctor/login',
        HOSPITAL: '/hospital/login',
        PHARMACIST: '/pharmacist/login',
      };
      throw new Error(
        `Access denied: This account belongs to ${match.role.toLowerCase()} portal. Please sign in at ${portalMap[match.role]}.`
      );
    }

    if (!verifyStoredPassword(match.record, password)) {
      throw new Error('Invalid email or password. Please verify your credentials.');
    }

    const token = buildSessionToken(match.user);
    return { token, user: match.user };
  },

  signup: async (payload) => {
    await delay(250);
    const data = getStoredData();
    const cleanEmail = (payload.email || '').toLowerCase().trim();
    const role = (payload.role || 'PATIENT').toUpperCase();

    if (!payload.name?.trim() || !cleanEmail || !payload.password) {
      throw new Error('Full name, email, and password are required.');
    }
    if (payload.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    // Check duplicate email across all role collections
    if (findAccountByEmail(data, cleanEmail)) {
      throw new Error('An account with this email already exists. Please log in instead.');
    }

    const passwordHash = hashPassword(payload.password);
    let createdUser = null;

    if (role === 'PATIENT') {
      const nextNum = 1000 + (data.patients?.length || 0) + 1;
      const patientId = `ML-PAT-${nextNum}`;
      const newPatient = {
        id: patientId,
        userId: `USR-PAT-${nextNum}`,
        name: payload.name.trim(),
        email: cleanEmail,
        phone: payload.phone || '+91 90000 00000',
        dob: payload.dob || '1998-01-01',
        age: payload.dob
          ? Math.max(1, new Date().getFullYear() - new Date(payload.dob).getFullYear())
          : 26,
        gender: payload.gender || 'Other',
        bloodGroup: payload.bloodGroup || 'O+',
        address: 'Bengaluru, Karnataka',
        qrCode: `HEALTHSYNC-PAT-${patientId}-SECURE`,
        passwordHash,
        avatar:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        emergencyContact: { name: 'Emergency Contact', phone: payload.phone || '' },
        healthProfile: {
          height: 170,
          weight: 68,
          allergies: ['None'],
          chronicConditions: ['None'],
          currentMedications: [],
          familyHistory: 'Not recorded yet',
          insurance: { provider: 'Self / Direct', policyNo: '' },
        },
      };
      data.patients = [...(data.patients || []), newPatient];
      createdUser = {
        id: newPatient.userId,
        name: newPatient.name,
        email: newPatient.email,
        role: 'PATIENT',
        patientId: newPatient.id,
        avatar: newPatient.avatar,
      };
    } else if (role === 'DOCTOR') {
      if (!payload.licenseNumber?.trim() || !payload.hospitalName?.trim()) {
        throw new Error('Medical license number and hospital name are required.');
      }
      const nextNum = (data.doctors?.length || 0) + 1;
      const docId = `DOC-0${nextNum}`;
      const newDoctor = {
        id: docId,
        userId: `USR-DOC-${nextNum}`,
        name: payload.name.trim().startsWith('Dr.')
          ? payload.name.trim()
          : `Dr. ${payload.name.trim()}`,
        email: cleanEmail,
        hospitalId: 'HOSP-01',
        hospitalName: payload.hospitalName.trim(),
        specialization: payload.specialization || 'Consultant Physician',
        department: payload.department || 'General Medicine',
        qualification: 'MBBS, MD',
        licenseNumber: payload.licenseNumber.trim(),
        consultationFee: 600,
        isOnDuty: true,
        availableSlots: ['09:30 AM', '11:00 AM', '02:30 PM', '04:00 PM'],
        passwordHash,
        avatar:
          'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&auto=format&fit=crop&q=80',
      };
      data.doctors = [...(data.doctors || []), newDoctor];
      createdUser = {
        id: newDoctor.userId,
        name: newDoctor.name,
        email: newDoctor.email,
        role: 'DOCTOR',
        doctorId: newDoctor.id,
        hospitalId: newDoctor.hospitalId,
        hospitalName: newDoctor.hospitalName,
        specialization: newDoctor.specialization,
        avatar: newDoctor.avatar,
      };
    } else if (role === 'PHARMACIST') {
      if (!payload.licenseNumber?.trim() || !payload.hospitalName?.trim()) {
        throw new Error('Pharmacy license number and hospital name are required.');
      }
      const nextNum = (data.pharmacists?.length || 0) + 1;
      const pharmId = `PHARM-0${nextNum}`;
      const newPharm = {
        id: pharmId,
        userId: `USR-PHARM-${nextNum}`,
        name: payload.name.trim(),
        email: cleanEmail,
        hospitalId: 'HOSP-01',
        hospitalName: payload.hospitalName.trim(),
        counter: `Counter ${nextNum} - Dispensary`,
        licenseNumber: payload.licenseNumber.trim(),
        passwordHash,
        avatar:
          'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=150&auto=format&fit=crop&q=80',
      };
      data.pharmacists = [...(data.pharmacists || []), newPharm];
      createdUser = {
        id: newPharm.userId,
        name: newPharm.name,
        email: newPharm.email,
        role: 'PHARMACIST',
        pharmacistId: newPharm.id,
        hospitalId: newPharm.hospitalId,
        hospitalName: newPharm.hospitalName,
        counter: newPharm.counter,
        avatar: newPharm.avatar,
      };
    } else if (role === 'HOSPITAL') {
      if (!payload.registrationNumber?.trim()) {
        throw new Error('Hospital registration number is required.');
      }
      const nextNum = (data.receptionists?.length || 0) + 1;
      const recId = `REC-0${nextNum}`;
      const newRec = {
        id: recId,
        userId: `USR-REC-${nextNum}`,
        name: payload.name.trim(),
        email: cleanEmail,
        hospitalId: 'HOSP-02',
        hospitalName: payload.hospitalName?.trim() || 'BMSCE Healthcare & Research',
        registrationNumber: payload.registrationNumber.trim(),
        role: 'Hospital Administrator',
        passwordHash,
        avatar:
          'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      };
      data.receptionists = [...(data.receptionists || []), newRec];
      createdUser = {
        id: newRec.userId,
        name: newRec.name,
        email: newRec.email,
        role: 'HOSPITAL',
        hospitalId: newRec.hospitalId,
        hospitalName: newRec.hospitalName,
        title: newRec.role,
        avatar: newRec.avatar,
      };
    }

    setStoredData(data);
    return {
      user: createdUser,
      token: buildSessionToken(createdUser),
    };
  },

  issuePersonaToken: (authUser) => buildSessionToken(authUser),
};
