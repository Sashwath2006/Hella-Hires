import os
import pathlib

# ==============================
# ---------- CONFIG ------------
# ==============================
DEFAULT_BASE_URL = os.environ.get("LLM_BASE_URL", "http://host.docker.internal:8000/v1")
DEFAULT_MODEL    = os.environ.get("LLM_MODEL", "local")
DEFAULT_API_KEY  = os.environ.get("LLM_API_KEY", "not-needed")

# ==============================
# ---------- GUARDRAILS --------
# ==============================
# NEW: Configuration for the separate safety guardrail model running on Ollama
GUARD_BASE_URL = os.environ.get("GUARD_LLM_BASE_URL", "http://host.docker.internal:11434/v1")
GUARD_MODEL    = os.environ.get("GUARD_LLM_MODEL", "hf.co/mradermacher/Llama-3.1-Nemotron-Safety-Guard-8B-v3-GGUF:Q4_K_M")
GUARD_API_KEY  = os.environ.get("GUARD_LLM_API_KEY", "ollama")


DEFAULT_EMB      = os.environ.get("EMB_MODEL", "text-embedding-3-small")  # used if server supports embeddings

# ==============================
# ---------- VOICE I/O ---------
# ==============================
DEFAULT_TTS_URL = os.environ.get("TTS_URL", "http://host.docker.internal:5000")
# DEFAULT_ASR_URL = os.environ.get("ASR_URL", "http://127.0.0.1:8000/")
DEFAULT_ASR_URL = os.environ.get("ASR_URL", "http://host.docker.internal:2022/v1/audio/transcriptions")

ROUND_ORDER = ["manager", "senior", "expert"]
AGENT_NAME = {
    "manager": "ManagerInterviewer",
    "senior": "SeniorDS_Interviewer",
    "expert": "ExpertDS_Interviewer",
}
AUTOSAVE_PATH = pathlib.Path("dar_autosave.json")
KB_DIR = pathlib.Path("rag")  # default folder for documents

DEPTH_LABEL = {1: "L1 Recall", 2: "L2 Application", 3: "L3 Analysis"}

RUBRICS = {
    "manager": {"criteria": {"clarity_star": 25, "ownership_impact": 25, "teamwork_communication": 25, "reflection": 15, "integrity": 10}},
    "senior":  {"criteria": {"problem_framing": 20, "architecture_design": 30, "tradeoffs": 25, "implementation_reasoning": 15, "communication": 10}},
    "expert":  {"criteria": {"conceptual_correctness": 35, "mechanistic_understanding": 25, "comparative_reasoning": 25, "math_intuition": 15}},
}