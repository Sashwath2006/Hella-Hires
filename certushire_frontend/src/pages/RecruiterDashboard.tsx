// file: certushire_frontend/src/pages/RecruiterDashboard.tsx

import { useState, useEffect } from 'react';
import { apiClient } from '../api';
import type { Requisition, RequisitionCreate } from '../types';
import { Link } from 'react-router-dom';
import './RecruiterDashboard.css';

export function RecruiterDashboard() {
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- Form State ---
  const [showModal, setShowModal] = useState(false);
  const [newReqTitle, setNewReqTitle] = useState("");
  const [newReqJd, setNewReqJd] = useState("");
  const [jdInputMethod, setJdInputMethod] = useState<"text" | "file">("text");
  const [jdFile, setJdFile] = useState<File | null>(null);

  const handleJdFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setJdFile(e.target.files[0]);
    }
  };

  // --- Data Fetching ---
  const fetchRequisitions = async () => {
    setLoading(true);
    setError(null);
    try {
      // Our Vite proxy will forward this to the backend
      const response = await apiClient.get<Requisition[]>('/requisitions');
      setRequisitions(response.data);
    } catch (err: any) {
      setError(`Failed to fetch requisitions: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // --- Effects ---
  useEffect(() => {
    fetchRequisitions();
  }, []); // Runs once on component mount

  // --- Event Handlers ---
  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newReqTitle) {
      alert("Title is required.");
      return;
    }

    let jdText = newReqJd;

    if (jdInputMethod === "file") {
      if (!jdFile) {
        alert("Please select a file.");
        return;
      }

      const formData = new FormData();
      formData.append("file", jdFile);

      try {
        const response = await apiClient.post<{ jd_text: string }>("/requisitions/upload-jd", formData);
        jdText = response.data.jd_text;
      } catch (err: any) {
        setError(`Failed to upload JD: ${err.message}`);
        return;
      }
    }

    if (!jdText) {
      alert("JD is required.");
      return;
    }

    const newReq: RequisitionCreate = {
      title: newReqTitle,
      jd_text: jdText,
    };

    try {
      await apiClient.post<Requisition>('/requisitions', newReq);
      // Success! Reset form, close modal, and refresh list
      setNewReqTitle("");
      setNewReqJd("");
      setJdFile(null);
      setJdInputMethod("text");
      setShowModal(false);
      fetchRequisitions(); // Re-fetch the list
    } catch (err: any) {
      setError(`Failed to create requisition: ${err.message}`);
    }
  };

  // --- Render ---
  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div>
          <h2>Recruiter Dashboard</h2>
          <p style={{ color: 'var(--neutral-600)', marginTop: '0.5rem' }}>Manage your requisitions and candidates</p>
        </div>
        <button onClick={() => setShowModal(true)} className="create-btn">
          + Create Requisition
        </button>
      </header>

      {/* Stats Section */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{requisitions.length}</div>
          <div className="stat-label">Active Requisitions</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{requisitions.reduce((acc, req) => acc + (req.status === 'OPEN' ? 1 : 0), 0)}</div>
          <div className="stat-label">Open Positions</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">0</div>
          <div className="stat-label">Pending Reviews</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">0</div>
          <div className="stat-label">Interviews Today</div>
        </div>
      </div>

      <div className="req-list-header">
        <h3>Recent Requisitions</h3>
      </div>

      {loading && <p>Loading requisitions...</p>}
      {error && <p className="error-message">{error}</p>}

      {!loading && !error && (
        <div className="req-grid">
          {requisitions.length === 0 ? (
            <div className="empty-state">
              <p>No requisitions found. Create one to get started!</p>
            </div>
          ) : (
            requisitions.map((req) => (
              <div key={req.id} className="req-card">
                <h3>{req.title}</h3>
                <div className="req-details">
                  <div className="req-detail-row">
                    <span className="req-detail-label">Status</span>
                    <span className={`status-badge ${req.status === 'OPEN' ? 'active' : ''}`}>{req.status}</span>
                  </div>
                  <div className="req-detail-row">
                    <span className="req-detail-label">ATS ID</span>
                    <span>{req.ats_id || 'N/A'}</span>
                  </div>
                  <div className="req-detail-row">
                    <span className="req-detail-label">Candidates</span>
                    <span>0</span>
                  </div>
                </div>
                <Link to={`/recruiter/requisition/${req.id}`} className="view-candidates-link">
                  View Details
                </Link>
              </div>
            ))
          )}
        </div>
      )}

      {/* --- Create New Requisition Modal --- */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Create New Requisition</h3>
            <form onSubmit={handleCreateNew}>
              <div className="form-group">
                <label htmlFor="title">Job Title</label>
                <input
                  id="title"
                  type="text"
                  value={newReqTitle}
                  onChange={(e) => setNewReqTitle(e.target.value)}
                  placeholder="e.g., Generative AI Engineer"
                />
              </div>
              <div className="form-group">
                <label htmlFor="jd">Job Description</label>
                <div className="jd-input-method-tabs">
                  <button type="button" className={jdInputMethod === "text" ? "active" : ""} onClick={() => setJdInputMethod("text")}>Text</button>
                  <button type="button" className={jdInputMethod === "file" ? "active" : ""} onClick={() => setJdInputMethod("file")}>File</button>
                </div>
                {jdInputMethod === "text" ? (
                  <textarea
                    id="jd"
                    value={newReqJd}
                    onChange={(e) => setNewReqJd(e.target.value)}
                    rows={10}
                    placeholder="Paste the full job description here..."
                  />
                ) : (
                  <input
                    id="jd-file"
                    type="file"
                    accept=".pdf"
                    onChange={handleJdFileChange}
                  />
                )}
              </div>
              <div className="form-actions">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}