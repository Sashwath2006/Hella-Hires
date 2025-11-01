// file: certushire_frontend/src/pages/HMReport.tsx

import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient } from '../api';
import type { DAR } from '../types';
import { SkillRadarChart } from '../components/SkillRadarChart';
import { DepthBarChart } from '../components/DepthBarChart';
import './HMReport.css'; // We'll create this

export function HMReport() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [dar, setDar] = useState<DAR | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showResume, setShowResume] = useState(false);

  useEffect(() => {
    const fetchReport = async () => {
      if (!sessionId) return;
      setLoading(true);
      setError(null);
      try {
        const response = await apiClient.get<DAR>(
          `/reports/${sessionId}`
        );
        setDar(response.data);
      } catch (err: any) {
        setError(`Failed to fetch report: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [sessionId]);

  const handleDownloadDar = () => {
    if (!dar) return;
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(dar, null, 2)
    )}`;
    const link = document.createElement("a");
    link.href = jsonString;
    link.download = `DAR_Report_${sessionId}.json`;
    link.click();
  };

  // --- Render Logic ---
  if (loading) {
    return <div className="loader">Loading Report...</div>;
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  if (!dar || !dar.synthesis) {
    return <p>No synthesis data found for this session.</p>;
  }

  const { synthesis } = dar;

  // Transform radar data from object to array for Recharts
  const radarChartData = synthesis.radar_data 
    ? Object.entries(synthesis.radar_data).map(([category, score]) => ({
        category: category,
        score: score,
      }))
    : [];
  
  // Calculate resume score (0-100 scale)
  let resumeScorePct = "N/A";
  if (synthesis.resume_assessment && synthesis.resume_assessment.suitability_index > 0) {
    // Converts 1-5 scale to 0-100
    const pct = (synthesis.resume_assessment.suitability_index - 1) / 4 * 100;
    resumeScorePct = `${pct.toFixed(0)}%`;
  }

  return (
    <div className="hm-portal-container">
      <header className="hm-header">
        <h2>Interview Report: {synthesis.resume_assessment?.verdict || 'N/A'}</h2>
        <p>Session ID: {sessionId}</p>
        <div className="header-actions">
          <button onClick={() => setShowResume(true)} className="btn-secondary">View Resume</button>
          <button onClick={handleDownloadDar} className="btn-primary">Download DAR</button>
        </div>
      </header>

      {/* --- Resume Modal --- */}
      {showResume && (
        <div className="modal-overlay" onClick={() => setShowResume(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Candidate Resume</h3>
            <pre className="resume-text">{dar.inputs?.cv_text || "No resume text found."}</pre>
            <button onClick={() => setShowResume(false)} className="btn-secondary">Close</button>
          </div>
        </div>
      )}

      {/* --- 1. Top-Line "Hype vs. Reality" KPIs --- */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-title">Resume Score (Claim)</div>
          <div className="kpi-value">{resumeScorePct}</div>
          <div className="kpi-desc">
            Verdict: {synthesis.resume_assessment?.verdict || 'N/A'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-title">Interview Score (Proof)</div>
          <div className="kpi-value">
            {synthesis.final_score?.toFixed(0) ?? 'N/A'}%
          </div>
          <div className="kpi-desc">Based on AI assessment</div>
        </div>
        <div className="kpi-card gap-card">
          <div className="kpi-title">Performance Gap</div>
          <div className="kpi-value">
            {synthesis.performance_gap?.toFixed(1) ?? 'N/A'}%
          </div>
          <div className="kpi-desc">Proof vs. Claim</div>
        </div>
      </div>

      {/* --- 2. Summaries --- */}
      <div className="summary-grid">
        <div className="summary-card">
          <h3>AI Summary</h3>
          {synthesis.summary ? <p>{synthesis.summary}</p> : <p>N/A</p>}
        </div>
        <div className="summary-card safety-card">
          <h3>Safety & Ethics</h3>
          {synthesis.safety_summary ? (
            <p className="safety-warning">{synthesis.safety_summary}</p>
          ) : (
            <p className="safety-ok">No safety violations detected.</p>
          )}
        </div>
      </div>

      {/* --- 3. Charts --- */}
      <div className="charts-grid">
        <div className="chart-container">
          <h3>Interview Skill Scores (Radar)</h3>
          {radarChartData.length > 0 ? (
            <SkillRadarChart data={radarChartData} />
          ) : (
            <p>No radar data available.</p>
          )}
        </div>
        <div className="chart-container">
          <h3>Max Knowledge Depth (Bar)</h3>
          {synthesis.depth_data.length > 0 ? (
            <DepthBarChart data={synthesis.depth_data} />
          ) : (
            <p>No depth data available.</p>
          )}
        </div>
      </div>
      
      {/* --- 4. Resume Pillar Scores (from streamlit_app.py) --- */}
      <div className="resume-pillars-container">
        <h3>Resume Pillar Assessment</h3>
        <div className="pillars-grid">
        {synthesis.resume_assessment?.pillar_scores.map((pillar) => (
          <div key={pillar.pillar} className="pillar-card">
            <h4>{pillar.pillar}</h4>
            <div className="pillar-score">{pillar.score.toFixed(1)} / 5.0</div>
            <p className="pillar-rationale">{pillar.rationale}</p>
          </div>
        ))}
        </div>
      </div>
      
    </div>
  );
}