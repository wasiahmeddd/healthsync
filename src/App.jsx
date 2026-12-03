import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { MainLayout } from './components/layout/MainLayout';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Public / Auth / Error Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { EditPage } from './pages/dev/EditPage';

// 1. Hospital Portal
import { HospitalOverviewPage } from './pages/hospital/HospitalOverviewPage';
import { HospitalAppointmentsPage } from './pages/hospital/HospitalAppointmentsPage';
import { HospitalBookAppointmentPage } from './pages/hospital/HospitalBookAppointmentPage';
import { HospitalRegisterPatientPage } from './pages/hospital/HospitalRegisterPatientPage';
import { ManageStaffPage } from './pages/hospital/ManageStaffPage';

// 2. Doctor Portal
import { DoctorQueue } from './pages/doctor/DoctorQueue';
import { ConsultationPage } from './pages/doctor/ConsultationPage';
import { SecondOpinionPage } from './pages/doctor/SecondOpinionPage';
import { DoctorPatientDetailPage } from './pages/doctor/DoctorPatientDetailPage';
import { ScanPrescriptionPage } from './pages/doctor/ScanPrescriptionPage';

// 3. Patient Portal
import { PatientDashboard } from './pages/patient/PatientDashboard';
import { PatientTimeline } from './pages/patient/PatientTimeline';
import { HealthProfilePage } from './pages/patient/HealthProfilePage';
import { DynamicRecordsPage } from './pages/patient/DynamicRecordsPage';
import { PrivacyCenterPage } from './pages/patient/PrivacyCenterPage';
import { SmartRemindersPage } from './pages/patient/SmartRemindersPage';
import { PatientPrescriptionsPage } from './pages/patient/PatientPrescriptionsPage';
import { PatientDocumentsPage } from './pages/patient/PatientDocumentsPage';

// 4. Pharmacist Portal
import { PharmacyQueue } from './pages/pharmacy/PharmacyQueue';
import { PharmacyStockPage } from './pages/pharmacy/PharmacyStockPage';

// Shared Authenticated Pages
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <Routes>
              {/* ── PUBLIC ENTRY & AUTH ROUTES ── */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/home" element={<Navigate to="/" replace />} />
              <Route path="/login" element={<LoginPage defaultTab="login" />} />
              <Route path="/signup" element={<LoginPage defaultTab="signup" />} />

              {/* Dedicated Login & Sign Up Routes per Portal */}
              <Route path="/hospital/login" element={<LoginPage fixedRole="HOSPITAL" defaultTab="login" />} />
              <Route path="/hospital/signup" element={<LoginPage fixedRole="HOSPITAL" defaultTab="signup" />} />

              <Route path="/doctor/login" element={<LoginPage fixedRole="DOCTOR" defaultTab="login" />} />
              <Route path="/doctor/signup" element={<LoginPage fixedRole="DOCTOR" defaultTab="signup" />} />

              <Route path="/patient/login" element={<LoginPage fixedRole="PATIENT" defaultTab="login" />} />
              <Route path="/patient/signup" element={<LoginPage fixedRole="PATIENT" defaultTab="signup" />} />

              <Route path="/pharmacist/login" element={<LoginPage fixedRole="PHARMACIST" defaultTab="login" />} />
              <Route path="/pharmacist/signup" element={<LoginPage fixedRole="PHARMACIST" defaultTab="signup" />} />
              <Route path="/pharmacy/login" element={<Navigate to="/pharmacist/login" replace />} />
              <Route path="/pharmacy/signup" element={<Navigate to="/pharmacist/signup" replace />} />

              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              {/* Protected Developer Settings (Requires Login) */}
              <Route
                path="/edit"
                element={
                  <ProtectedRoute loginPath="/login">
                    <EditPage />
                  </ProtectedRoute>
                }
              />

              {/* ── 1. PROTECTED HOSPITAL PORTAL (HOSPITAL ROLE ONLY) ── */}
              <Route
                element={
                  <ProtectedRoute allowedRoles={['HOSPITAL']} loginPath="/hospital/login">
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/hospital" element={<Navigate to="/hospital/overview" replace />} />
                <Route path="/hospital/overview" element={<HospitalOverviewPage />} />
                <Route path="/hospital/appointments" element={<HospitalAppointmentsPage />} />
                <Route path="/hospital/book-appointment" element={<HospitalBookAppointmentPage />} />
                <Route path="/hospital/register-patient" element={<HospitalRegisterPatientPage />} />
                <Route path="/hospital/staff" element={<ManageStaffPage />} />
                <Route path="/hospital/dashboard" element={<Navigate to="/hospital/overview" replace />} />
                <Route path="/hospital/register" element={<Navigate to="/hospital/register-patient" replace />} />
                <Route path="/hospital/book" element={<Navigate to="/hospital/book-appointment" replace />} />
              </Route>

              {/* ── 2. PROTECTED DOCTOR PORTAL (DOCTOR ROLE ONLY) ── */}
              <Route
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR']} loginPath="/doctor/login">
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/doctor" element={<Navigate to="/doctor/queue" replace />} />
                <Route path="/doctor/queue" element={<DoctorQueue />} />
                <Route path="/doctor/patients/:patientId" element={<DoctorPatientDetailPage />} />
                <Route path="/doctor/consultation/:appointmentId" element={<ConsultationPage />} />
                <Route path="/doctor/consultation" element={<ConsultationPage />} />
                <Route path="/doctor/scan-prescription" element={<ScanPrescriptionPage />} />
                <Route path="/doctor/second-opinion" element={<SecondOpinionPage />} />
              </Route>

              {/* ── 3. PROTECTED PATIENT PORTAL (PATIENT ROLE ONLY) ── */}
              <Route
                element={
                  <ProtectedRoute allowedRoles={['PATIENT']} loginPath="/patient/login">
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/patient" element={<Navigate to="/patient/dashboard" replace />} />
                <Route path="/patient/dashboard" element={<PatientDashboard />} />
                <Route path="/patient/timeline" element={<PatientTimeline />} />
                <Route path="/patient/health-profile" element={<HealthProfilePage />} />
                <Route path="/patient/records" element={<DynamicRecordsPage />} />
                <Route path="/patient/prescriptions" element={<PatientPrescriptionsPage />} />
                <Route path="/patient/documents" element={<PatientDocumentsPage />} />
                <Route path="/patient/privacy" element={<PrivacyCenterPage />} />
                <Route path="/patient/reminders" element={<SmartRemindersPage />} />
                <Route path="/patient/profile" element={<Navigate to="/patient/health-profile" replace />} />
                <Route path="/patient/dynamic-records" element={<Navigate to="/patient/records" replace />} />
              </Route>

              {/* ── 4. PROTECTED PHARMACIST PORTAL (PHARMACIST ROLE ONLY) ── */}
              <Route
                element={
                  <ProtectedRoute allowedRoles={['PHARMACIST']} loginPath="/pharmacist/login">
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/pharmacist" element={<Navigate to="/pharmacist/queue" replace />} />
                <Route path="/pharmacist/queue" element={<PharmacyQueue />} />
                <Route path="/pharmacist/history" element={<PharmacyStockPage />} />
                <Route path="/pharmacist/stock" element={<PharmacyStockPage />} />
                <Route path="/pharmacy" element={<Navigate to="/pharmacist/queue" replace />} />
                <Route path="/pharmacy/queue" element={<Navigate to="/pharmacist/queue" replace />} />
                <Route path="/pharmacy/history" element={<Navigate to="/pharmacist/history" replace />} />
                <Route path="/pharmacy/stock" element={<Navigate to="/pharmacist/stock" replace />} />
              </Route>

              {/* ── SHARED AUTHENTICATED ROUTES (ANY LOGGED-IN USER) ── */}
              <Route
                element={
                  <ProtectedRoute loginPath="/login">
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              {/* Catch-All */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
