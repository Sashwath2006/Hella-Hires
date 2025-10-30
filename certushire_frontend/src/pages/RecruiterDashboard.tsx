// file: certushire_frontend/src/pages/RecruiterDashboard.tsx

import { useState, useEffect } from 'react';
import { apiClient } from '../api';    
import type { Requisition, RequisitionCreate } from '../types';
import { Link } from 'react-router-dom';
import './RecruiterDashboard.css'; // We'll create this file

export function RecruiterDashboard() {
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- Form State ---
  const [showModal, setShowModal] = useState(false);
  const [newReqTitle, setNewReqTitle] = useState("");
  const [newReqJd, setNewReqJd] = useState("");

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
    if (!newReqTitle || !newReqJd) {
      alert("Title and JD are required.");
      return;
    }
    
    const newReq: RequisitionCreate = {
      title: newReqTitle,
      jd_text: newReqJd,
    };

    try {
      await apiClient.post<Requisition>('/requisitions', newReq);                                                                                         
      // Success! Reset form, close modal, and refresh list
      setNewReqTitle("");
      setNewReqJd("");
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
        <h2>Recruiter Dashboard</h2>
        <button onClick={() => setShowModal(true)} className="create-btn">
          + Create Requisition
        </button>
      </header>

      {loading && <p>Loading requisitions...</p>}
      {error && <p className="error-message">{error}</p>}
      
      {!loading && !error && (
        <div className="req-list">
          {requisitions.length === 0 ? (
            <p>No requisitions found. Create one to get started!</p>
          ) : (
            requisitions.map((req) => (
              <div key={req.id} className="req-card">
                <h3>{req.title}</h3>
                <p><strong>Status:</strong> {req.status}</p>
                <p><strong>ATS ID:</strong> {req.ats_id || 'N/A'}</p>
                <Link to={`/recruiter/requisition/${req.id}`} className="view-candidates-link">
                  View Candidates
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
                <textarea
                  id="jd"
                  value={newReqJd}
                  onChange={(e) => setNewReqJd(e.target.value)}
                  rows={10}
                  placeholder="Paste the full job description here..."
                />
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