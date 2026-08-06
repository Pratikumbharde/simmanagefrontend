import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './context/AuthContext'
import { useBranding } from './components/Logo'
import Layout from './layouts/Layout'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import Dashboard from './pages/Dashboard'
import SIMs from './pages/SIMs'
import Recharges from './pages/Recharges'
import CallLogs from './pages/CallLogs'
import Notifications from './pages/Notifications'
import Companies from './pages/Companies'
import Subscriptions from './pages/Subscriptions'
import Settings from './pages/Settings'
import Reports from './pages/Reports'
import Users from './pages/Users'
import AuditLogs from './pages/AuditLogs'
import Subscription from './pages/Subscription'
import WhatsAppMessages from './pages/WhatsAppMessages'
import TelegramMessages from './pages/TelegramMessages'
import SmsLogs from './pages/SmsLogs'
import WifiMonitor from './pages/WifiMonitor'
import WifiDevices from './pages/WifiDevices'
import CallAutomation from './pages/CallAutomation' // [CALL AUTOMATION]
import Cameras from './pages/cctv/Cameras'
import CameraDetail from './pages/cctv/CameraDetail'
import SnapshotViewer from './pages/cctv/SnapshotViewer'
import Snapshots from './pages/cctv/Snapshots'
import CctvPage from './pages/cctv/CctvPage'
import CctvAgents from './pages/cctv/Agents'
import CctvOffices from './pages/cctv/Offices'
import HealthDashboard from './pages/cctv/HealthDashboard'
import DownloadAgent from './pages/cctv/DownloadAgent'
import { SocketProvider } from './context/SocketContext'
import Leads from './pages/Leads'
import LandingContent from './pages/LandingContent'
import PaymentHistory from './pages/PaymentHistory'
import PaymentSuccess from './pages/PaymentSuccess'
import PaymentFailure from './pages/PaymentFailure'
import LegalPage from './pages/LegalPage'
import LegalPages from './pages/LegalPages'

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/app/dashboard" replace />
  }

  return children
}

// Public Route Component
const PublicRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/app/dashboard" replace />
  }

  return children
}

// Lightweight component that applies dynamic favicon on app load
function FaviconUpdater() {
  useBranding() // This hook fetches branding and calls applyFavicon internally
  return null
}

function App() {
  return (
    <>
      <FaviconUpdater />
    <AuthProvider>
      <SocketProvider>
      <Router>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#fff',
              color: '#1e293b',
              boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
              borderRadius: '0.75rem',
              padding: '1rem',
            },
            success: {
              iconTheme: {
                primary: '#22c55e',
                secondary: '#fff',
              },
            },
            error: {
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/privacy-policy" element={<LegalPage slug="privacy-policy" />} />
          <Route path="/terms-of-service" element={<LegalPage slug="terms-of-service" />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/payment/failure" element={<PaymentFailure />} />
          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicRoute>
                <ForgotPassword />
              </PublicRoute>
            }
          />
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="sims" element={<SIMs />} />
            <Route path="recharges" element={<Recharges />} />
            <Route path="call-logs" element={<CallLogs />} />
            <Route path="sms" element={<SmsLogs />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="reports" element={<Reports />} />
            <Route path="users" element={<Users />} />
            <Route path="audit-logs" element={<AuditLogs />} />
            <Route
              path="subscription"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Subscription />
                </ProtectedRoute>
              }
            />
            <Route
              path="companies"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <Companies />
                </ProtectedRoute>
              }
            />
            <Route
              path="leads"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <Leads />
                </ProtectedRoute>
              }
            />
            <Route
              path="subscriptions"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <Subscriptions />
                </ProtectedRoute>
              }
            />
            <Route
              path="landing-content"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <LandingContent />
                </ProtectedRoute>
              }
            />
            <Route
              path="payment-history"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <PaymentHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="legal-pages"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <LegalPages />
                </ProtectedRoute>
              }
            />
            <Route path="whatsapp" element={<WhatsAppMessages />} />
            <Route path="telegram" element={<TelegramMessages />} />
            <Route path="wifi-monitor" element={<WifiMonitor />} />
            <Route path="wifi-devices" element={<WifiDevices />} />
            <Route path="call-automation" element={<CallAutomation />} />
            {/* CCTV Monitoring Routes */}
            <Route path="cctv" element={<CctvPage />} />
            <Route path="cameras" element={<Cameras />} />
            <Route path="cameras/:id" element={<CameraDetail />} />
            <Route path="cameras/:id/snapshots" element={<SnapshotViewer />} />
            <Route path="snapshots" element={<Snapshots />} />
            <Route path="cctv/agents" element={<CctvAgents />} />
            <Route path="cctv/offices" element={<CctvOffices />} />
            <Route path="cctv/download" element={<DownloadAgent />} />
            <Route path="cctv/health" element={<HealthDashboard />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
      </SocketProvider>
    </AuthProvider>
    </>
  )
}

export default App