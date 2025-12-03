// file: certushire_frontend/src/App.tsx

import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { RecruiterDashboard } from './pages/RecruiterDashboard';
import { CandidatePortal } from './pages/CandidatePortal';
import { HMReport } from './pages/HMReport';
import { LoginPage } from './pages/LoginPage';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import { RequisitionDetails } from './pages/RequisitionDetails';
import { CandidateLoginPage } from './pages/CandidateLoginPage';
import './App.css';

function App() {
  const { isAuthenticated, logout, user } = useAuth();

  const location = useLocation();
  const isCandidateLogin = ['/candidate-login'].includes(location.pathname);
  const isCandidatePortal = location.pathname.startsWith('/candidate/');
  const isFullScreen = isCandidateLogin || isCandidatePortal;
  const isTransparentNav = isCandidateLogin;

  return (
    <>
      <nav className={`main-nav ${isTransparentNav ? 'transparent-nav' : ''}`}>
        <div className="nav-content">
          <Link
            to={isAuthenticated ? '/recruiter' : '/login'}
            className="nav-brand-link"
          >
            {/* Placeholder for Logo if needed */}
            <h3>CertusHire</h3>
          </Link>

          <div className="nav-links">
            {isAuthenticated ? (
              <>
                <span className="user-welcome">Welcome, {user?.full_name}</span>
                <Link to="/recruiter">Dashboard</Link>
                <button onClick={logout} className="logout-btn">
                  Sign Out
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-secondary" style={{ color: 'var(--brand-primary)', padding: '0.5rem 1.2rem' }}>
                Login
              </Link>
            )}
          </div>
        </div>
      </nav>

      <main className={`main-content ${isFullScreen ? 'full-screen' : ''}`}>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/candidate-login" element={<CandidateLoginPage />} />
          <Route path="/candidate/:sessionId" element={<CandidatePortal />} />


          {/* Protected Routes */}
          <Route
            path="/recruiter"
            element={
              <ProtectedRoute>
                <RecruiterDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruiter/requisition/:reqId"
            element={
              <ProtectedRoute>
                <RequisitionDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hm/:sessionId"
            element={
              <ProtectedRoute>
                <HMReport />
              </ProtectedRoute>
            }
          />

          {/* Default route */}
          <Route
            path="*"
            element={
              <Navigate
                to={isAuthenticated ? '/recruiter' : '/login'}
                replace
              />
            }
          />
        </Routes>
      </main>
    </>
  );
}

export default App;
