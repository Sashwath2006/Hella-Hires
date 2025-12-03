// file: certushire_frontend/src/pages/RequisitionDetails.tsx

import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiClient } from '../api';
import { AxiosError } from 'axios';
import type { RequisitionDetails } from '../types';
import './RequisitionDetails.css';

export function RequisitionDetails() {
  const { reqId } = useParams<{ reqId: string }>();
  const [requisition, setRequisition] = useState<RequisitionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- Form State ---
  const [showModal, setShowModal] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteCV, setInviteCV] = useState("");
  const [cvInputMethod, setCvInputMethod] = useState<"text" | "file">("text");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const handleCvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setCvFile(e.target.files[0]);
    }
  };

  // --- Data Fetching ---
  const fetchRequisitionDetails = async () => {
    // Don't set loading to true for polling, only for initial load
    if (!requisition) {
      setLoading(true);
    }
    setError(null);
    try {
      const response = await apiClient.get<RequisitionDetails>(
        `/requisitions/${reqId}`
      );
      setRequisition(response.data);
    } catch (err: any) {
      setError(`Failed to fetch requisition details: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // --- Initial Fetch Effect ---
  useEffect(() => {
    if (reqId) {
      fetchRequisitionDetails();
    }
  }, [reqId]);

  // --- Polling Effect ---
  useEffect(() => {
    // Check if there are any candidates still in "invited" or "processing" status
    const hasPending = (requisition?.interview_sessions || []).some(
      (s) => s.status === 'invited' || s.status === 'processing'
    );

    if (hasPending && !loading) {
      // If so, set a timer to re-fetch the data in 3 seconds
      const timer = setTimeout(() => {
        fetchRequisitionDetails();
      }, 3000); // Poll every 3 seconds

      // Clean up the timer if the component unmounts
      return () => clearTimeout(timer);
    }
  }, [requisition, loading]); // This effect runs every time the 'requisition' or 'loading' data changes


  // --- Event Handlers ---
  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!inviteName || !inviteEmail) {
      setInviteError("Name and email are required.");
      return;
    }

    let cvText = inviteCV;

    if (cvInputMethod === "file") {
      if (!cvFile) {
        setInviteError("Please select a file.");
        return;
      }

      const formData = new FormData();
      formData.append("file", cvFile);

      try {
        const response = await apiClient.post<{ cv_text: string }>("/interviews/upload-cv", formData);
        cvText = response.data.cv_text;
      } catch (err: any) {
        setInviteError(`Failed to upload CV: ${err.message}`);
        return;
      }
    }

    if (!cvText) {
      setInviteError("CV is required.");
      return;
    }

    setInviteError(null);

    try {
      await apiClient.post('/interviews', {
        requisition_id: Number(reqId),
        candidate_email: inviteEmail,
        candidate_name: inviteName,
        cv_text: cvText,
      });

      // Success! Close modal, clear form, and refresh the list
      setShowModal(false);
      setInviteName("");
      setInviteEmail("");
      setInviteCV("");
      setCvFile(null);
      setCvInputMethod("text");
      fetchRequisitionDetails(); // Re-fetch to show the new candidate

    } catch (err: any) {
      const axiosError = err as AxiosError;
      if (axiosError.response?.data) {
        setInviteError(`Invite failed: ${JSON.stringify(axiosError.response.data)}`);
      } else {
        setInviteError(`Invite failed: ${err.message}`);
      }
    }
  };

  // --- Render ---
  if (loading && !requisition) return <p className="loader">Loading details...</p>;
  if (error) return <p className="error-message">{error}</p>;
  if (!requisition) return <p>Requisition not found.</p>;

  return (
    <div className="details-container">
      <header className="details-header">
        <div>
          <Link to="/recruiter" className="back-link">&larr; Back to Dashboard</Link>
          <h2>{requisition.title}</h2>
          <span className={`status-badge status-${requisition.status.toLowerCase()}`}>
            {requisition.status}
          </span>
        </div>
        <button onClick={() => setShowModal(true)} className="create-btn">
          + Invite Candidate
        </button>
      </header>

      {/* Stats Section */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{(requisition.interview_sessions || []).length}</div>
          <div className="stat-label">Total Candidates</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {(requisition.interview_sessions || []).filter(s => s.status === 'completed').length}
          </div>
          <div className="stat-label">Completed Interviews</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {((requisition.interview_sessions || [])
              .filter(s => s.dar_data?.resume_assessment?.suitability_index)
              .reduce((acc, s) => acc + (s.dar_data?.resume_assessment?.suitability_index || 0), 0) /
              ((requisition.interview_sessions || []).filter(s => s.dar_data?.resume_assessment?.suitability_index).length || 1)
            ).toFixed(1)}
          </div>
          <div className="stat-label">Avg Suitability Score</div>
        </div>
      </div>

      {/* --- Candidate List --- */}
      <div className="pipeline-container">
        <h3>Candidate Pipeline</h3>
        {(requisition.interview_sessions || []).length === 0 ? (
          <p>No candidates have been invited yet.</p>
        ) : (
          <table className="pipeline-table">
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Email</th>
                <th>Status</th>
                <th>Resume Score</th>
                <th>Access Code</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(requisition.interview_sessions || []).map(session => (
                <tr key={session.session_uuid}>
                  <td>{session.candidate.full_name}</td>
                  <td>{session.candidate.email}</td>
                  <td>
                    <span className={`status-badge status-${session.status}`}>
                      {session.status}
                    </span>
                  </td>
                  <td>
                    {session.dar_data?.resume_assessment?.suitability_index
                      ? `${session.dar_data.resume_assessment.suitability_index.toFixed(1)} / 5.0`
                      : (session.status === 'processing' ? 'Analyzing...' : 'N/A')
                    }
                  </td>
                  <td>
                    <strong className="access-code">{session.access_code}</strong>
                  </td>
                  <td className="actions-cell">
                    <button
                      className="btn-table"
                      onClick={() => {
                        const inviteText = `Hello,\n\nHere is your link and access code for the interview:\n\nLink: http://localhost:5173/candidate-login\nAccess Code: ${session.access_code}\n\nBest regards,\nCertusHire`;
                        navigator.clipboard.writeText(inviteText);
                        alert("Invite details copied to clipboard!");
                      }}
                    >
                      Copy Invite
                    </button>
                    <Link to={`/hm/${session.session_uuid}`} className="btn-table btn-secondary">
                      View Report
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* --- Invite Candidate Modal --- */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Invite New Candidate</h3>
            <form onSubmit={handleInvite}>
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="cv">Paste Candidate CV</label>
                <div className="cv-input-method-tabs">
                  <button type="button" className={cvInputMethod === "text" ? "active" : ""} onClick={() => setCvInputMethod("text")}>Text</button>
                  <button type="button" className={cvInputMethod === "file" ? "active" : ""} onClick={() => setCvInputMethod("file")}>File</button>
                </div>
                {cvInputMethod === "text" ? (
                  <textarea
                    id="cv"
                    value={inviteCV}
                    onChange={(e) => setInviteCV(e.target.value)}
                    rows={10}
                  />
                ) : (
                  <input
                    id="cv-file"
                    type="file"
                    accept=".pdf"
                    onChange={handleCvFileChange}
                  />
                )}
              </div>

              {inviteError && <p className="error-message">{inviteError}</p>}

              <div className="form-actions">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Send Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}