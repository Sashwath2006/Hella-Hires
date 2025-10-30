// file: certushire_frontend/src/types.ts

// --- Auth Types ---
export interface User {
  email: string;
  full_name: string;
  role: string;
}

// --- Recruiter Dashboard Types ---
export interface Requisition {
  id: number;
  title: string;
  jd_text: string;
  ats_id: string | null;
  status: string;
  owner_id: number;
}

export interface RequisitionCreate {
  title: string;
  jd_text: string;
  ats_id?: string;
}

// --- Candidate & Session Types ---
export interface Candidate {
  id: number;
  email: string;
  full_name: string;
  cv_text: string;
}

export interface InterviewSession {
  id: number;
  session_uuid: string;
  status: string;
  access_code: string;
  requisition_id: number;
  candidate_id: number;
  dar_data: {
    resume_assessment: ResumeAssessment | null;
  };
  candidate: Candidate;
}

// --- Requisition Details Page Type ---
export interface RequisitionDetails extends Requisition {
  interview_sessions: InterviewSession[];
}

// --- HM Report Types (from dar3_schemas.py) ---
export interface ResumePillarScore {
  pillar: string;
  score: number;
  rationale: string;
}

export interface ResumeAssessment {
  suitability_index: number;
  verdict: string;
  pillar_scores: ResumePillarScore[];
}

export interface Synthesis {
  final_score: number | null;
  summary: string | null;
  safety_summary: string | null;
  resume_assessment: ResumeAssessment | null;
  performance_gap: number | null;
  radar_data: { [key: string]: number };
  heatmap_data: any[];
  depth_data: { category: string; max_depth: number }[];
  fidelity_data: any[];
}