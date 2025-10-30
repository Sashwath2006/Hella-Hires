// file: certushire_frontend/src/App.tsx

import { Routes, Route, Link, Navigate } from 'react-router-dom';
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

  return (
    <>
      <nav className="main-nav">
        <div className="nav-content"> {/* <-- Added wrapper */}
          <Link
            to={isAuthenticated ? '/recruiter' : '/login'}
            className="nav-brand-link"
          >
            <h3>CertusHire</h3>
          </Link>

          <div className="nav-links">
            {isAuthenticated ? (
              <>
                <span>Welcome, {user?.full_name}</span>
                <Link to="/recruiter">Recruiter Portal</Link>
                <Link to="/hm/test-uuid">HM Report (Demo)</Link>
                <button onClick={logout} className="logout-btn">
                  Logout
                </button>
              </>
            ) : (
              <Link to="/login">Login</Link>
            )}
          </div>
        </div> {/* <-- End wrapper */}
      </nav>

      <main className="main-content">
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
