// file: certushire_frontend/src/pages/HMReport.tsx

import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient } from '../api';
import type { Synthesis } from '../types';
import { SkillRadarChart } from '../components/SkillRadarChart';
import { DepthBarChart } from '../components/DepthBarChart';
import './HMReport.css'; // We'll create this

export function HMReport() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [synthesis, setSynthesis] = useState<Synthesis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchReport = async () => {
      if (!sessionId) return;
      setLoading(true);
      setError(null);
      try {
        const response = await apiClient.get<Synthesis>(
          `/reports/${sessionId}`
        );
        setSynthesis(response.data);
      } catch (err: any) {
        setError(`Failed to fetch report: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [sessionId]);

  // --- Render Logic ---
  if (loading) {
    return <div className="loader">Loading Report...</div>;
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  if (!synthesis) {
    return <p>No synthesis data found for this session.</p>;
  }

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
      </header>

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