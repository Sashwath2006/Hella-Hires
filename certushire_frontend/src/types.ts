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

export interface DAR {
  meta: {
    interview_id: string;
    candidate_name: string;
    timestamps: {
      created: number;
      interview_start: number;
      round_start: number;
    };
    routing: {
      current_round: string | null;
      round_order: string[];
      next_node_override: string | null;
    };
    ui: {
      message_for_user: string | null;
      paused_by_human: boolean;
    };
  };
  resume_assessment: ResumeAssessment;
  inputs: {
    jd_text: string;
    cv_text: string;
  };
  constraints: any;
  categories: any;
  interview_log: any[];
  synthesis: Synthesis;
  audit: any;
  errors: string[];
}