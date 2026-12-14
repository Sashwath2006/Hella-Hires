from fastapi import FastAPI, Depends, HTTPException
from fastapi import UploadFile, File, Body, status
from fastapi.responses import StreamingResponse
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from .security import (
    get_password_hash, create_access_token, verify_password,
    decode_access_token, oauth2_scheme, TokenData,
    ACCESS_TOKEN_EXPIRE_MINUTES
)
from .hellahire_models import User  # Make sure User is imported
from datetime import timedelta
import io
import os
from typing import Optional
from sqlmodel import Session, select, SQLModel
from sqlalchemy.orm import selectinload
from .hellahire_schemas import RequisitionDetails
from contextlib import asynccontextmanager
import uuid
import logging

logging.basicConfig(level=logging.INFO)

# Import your new models and DB setup
from .db import get_session, create_db_and_tables, engine
from .hellahire_models import Requisition, Candidate, InterviewSession, User
from .hellahire_schemas import DAR3 # Your Pydantic model
from .worker import start_interview_task, process_answer_task

# Import your coordinator (for synchronous tasks)
from .hellahire_coordinator import Coordinator
from .hellahire_llm_client import get_client
from .hellahire_retriever import KBIndex
from .hellahire_config import DEFAULT_BASE_URL, DEFAULT_API_KEY, DEFAULT_MODEL, DEFAULT_EMB, KB_DIR, AGENT_NAME
from .asr_utils import transcribe_audio, ASRError
from .tts_utils import get_tts_audio, TTSError
from .hellahire_config import DEFAULT_TTS_URL, DEFAULT_ASR_URL
from .hellahire_guards import SAFETY_TAXONOMY
# --- Pydantic API Models (for request bodies) ---

class CandidateLoginRequest(BaseModel):
    email: str
    access_code: str

class RequisitionCreate(SQLModel):
    title: str
    jd_text: str
    ats_id: Optional[str] = None

class InterviewCreate(SQLModel):
    requisition_id: int
    candidate_email: str
    candidate_name: str
    cv_text: str

class AnswerCreate(SQLModel):
    answer_text: str
    q_id: str # <-- ADDED
    category: str
    subtopic: str
    is_follow_up: bool
    context: list # Add context to receive conversation history
    question: str

class UserCreate(SQLModel):
    email: str
    full_name: str
    password: str
    role: str = "recruiter"

class Token(BaseModel):
    access_token: str
    token_type: str
    user: dict

# --- FastAPI App Lifecycle ---

app_state = {}

@asynccontextmanager
async def lifespan(app: FastAPI):
    # On startup, create the DB tables
    print("Creating database and tables...")
    create_db_and_tables()

    # --- NEW: Initialize Coordinator and KBIndex once ---
    print("Initializing Coordinator and loading Knowledge Base...")
    client = get_client(DEFAULT_BASE_URL, DEFAULT_API_KEY)
    kb = KBIndex(client, DEFAULT_EMB)
    kb.load_folder(KB_DIR)
    app_state["coordinator"] = Coordinator(client, DEFAULT_MODEL, kb)
    print(f"Knowledge Base loaded with {len(kb.docs)} documents.")
    # --- END NEW ---

    # Create a default demo user if they don't exist
    with Session(engine) as session:
        demo_email = "recruiter@hellahire.com"
        default_user = session.exec(
            select(User).where(User.email == demo_email)
        ).first()

        if not default_user:
            print("Creating demo recruiter user...")
            demo_user = User(
                email=demo_email,
                full_name="Demo Recruiter",
                hashed_password=get_password_hash("password123"),
                role="recruiter"
            )
            session.add(demo_user)
            session.commit()

    yield
    # On shutdown (if needed)
    print("Shutting down...")
    app_state.clear()

app = FastAPI(title="HellaHire API", lifespan=lifespan)

# --- Helper to get a live coordinator ---
def get_live_coordinator() -> Coordinator:
    """Gets the singleton Coordinator instance from the app state."""
    return app_state["coordinator"]

# --- API Endpoints ---
# --- Auth Endpoints ---

@app.post("/api/v1/register", response_model=User)
def register_user(
    user_data: UserCreate, 
    session: Session = Depends(get_session)
):
    """Creates a new user with a hashed password."""
    existing_user = session.exec(
        select(User).where(User.email == user_data.email)
    ).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed_password = get_password_hash(user_data.password)

    # Create a new User DB object
    db_user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        hashed_password=hashed_password,
        role=user_data.role
    )

    session.add(db_user)
    session.commit()
    session.refresh(db_user)
    return db_user

@app.post("/api/v1/login", response_model=Token)
def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    session: Session = Depends(get_session)
):
    """Logs in a user and returns a JWT token."""
    user = session.exec(
        select(User).where(User.email == form_data.username) # OAuth form uses 'username' for email
    ).first()

    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "role": user.role}, 
        expires_delta=access_token_expires
    )

    return Token(
        access_token=access_token, 
        token_type="bearer",
        user={"email": user.email, "full_name": user.full_name, "role": user.role}
    )

@app.post("/api/v1/candidate-login")
def candidate_login(
    data: CandidateLoginRequest,
    session: Session = Depends(get_session)
):
    """
    Logs in a candidate using their email and a unique access code.
    Returns the session_uuid if successful.
    """
    # We must join InterviewSession with Candidate to check the email
    statement = select(InterviewSession).join(Candidate).where(
        Candidate.email == data.email,
        InterviewSession.access_code == data.access_code.upper(),
        InterviewSession.status == "invited" # Only allow login for "invited" sessions
    )

    interview_session = session.exec(statement).first()

    if not interview_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or access code, or interview is not in 'invited' state."
        )

    return {"session_uuid": interview_session.session_uuid, "candidate_name": interview_session.candidate.full_name}

# --- Dependency to get current user ---
def get_current_user(
    token: str = Depends(oauth2_scheme), 
    session: Session = Depends(get_session)
) -> User:
    """Decodes token, gets email, and fetches user from DB."""
    token_data = decode_access_token(token)
    user = session.exec(
        select(User).where(User.email == token_data.email)
    ).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user

@app.get("/api/v1/")
def get_root():
    return {"message": "Welcome to HellaHire API"}

# --- Requisition Endpoints ---

@app.post("/api/v1/requisitions", response_model=Requisition)
def create_requisition(
    req_data: RequisitionCreate, 
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    db_req = Requisition(
        title=req_data.title,
        jd_text=req_data.jd_text,
        ats_id=req_data.ats_id,
        owner_id=current_user.id  # <-- SET OWNER FROM TOKEN
    )
    session.add(db_req)
    session.commit()
    session.refresh(db_req)
    return db_req

import fitz  # PyMuPDF

@app.post("/api/v1/requisitions/upload-jd")
def upload_jd(
    file: UploadFile = File(...),
):
    """Uploads a JD file, parses it, and returns the text."""
    try:
        doc = fitz.open(stream=file.file.read(), filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        return {"jd_text": text}
    except Exception as e:
        logging.error(f"Failed to parse JD: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to parse JD: {e}")

@app.get("/api/v1/requisitions", response_model=list[Requisition])
def get_requisitions(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get all requisitions for the currently logged-in recruiter.
    """
    # Only return requisitions OWNED by the current user
    statement = select(Requisition).where(Requisition.owner_id == current_user.id)
    requisitions = session.exec(statement).all()
    return requisitions

@app.get("/api/v1/requisitions/{req_id}", response_model=RequisitionDetails)
def get_requisition_details(
    req_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get a single requisition by its ID, including its candidates.
    Ensures the user owns this requisition.
    """
    # This explicit query forces SQLAlchemy to load the nested
    # relationships every time, bypassing the simple query cache.
    statement = select(Requisition).where(
        Requisition.id == req_id,
        Requisition.owner_id == current_user.id
    ).options(
        # Force it to load the list of interview_sessions...
        selectinload(Requisition.interview_sessions)
        # ...and for each session, also load its related candidate.
        .selectinload(InterviewSession.candidate)
    )

    requisition = session.exec(statement).first()

    if not requisition:
        raise HTTPException(status_code=404, detail="Requisition not found or you do not have access")

    return requisition
# --- Interview Endpoints ---

@app.post("/api/v1/interviews/upload-cv")
def upload_cv(
    file: UploadFile = File(...),
):
    """Uploads a CV file, parses it, and returns the text."""
    try:
        doc = fitz.open(stream=file.file.read(), filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        return {"cv_text": text}
    except Exception as e:
        logging.error(f"Failed to parse CV: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to parse CV: {e}")

@app.post("/api/v1/interviews", response_model=InterviewSession)
def create_interview(
    data: InterviewCreate, 
    session: Session = Depends(get_session)
):
    # 1. Find or create candidate (same as before)
    candidate = session.exec(
        select(Candidate).where(Candidate.email == data.candidate_email)
    ).first()
    if not candidate:
        candidate = Candidate(
            email=data.candidate_email,
            full_name=data.candidate_name,
            cv_text=data.cv_text
        )
        session.add(candidate)
        session.commit()
        session.refresh(candidate)

    # 2. Get Requisition (same as before)
    requisition = session.get(Requisition, data.requisition_id)
    if not requisition:
        raise HTTPException(status_code=404, detail="Requisition not found")

    # 3. Create a MINIMAL DAR3 stub
    dar = DAR3()
    dar.meta["candidate_name"] = candidate.full_name
    dar.inputs["jd_text"] = requisition.jd_text
    dar.inputs["cv_text"] = candidate.cv_text

    # 4. Create the SQL InterviewSession with "invited" status
    db_session = InterviewSession(
        session_uuid=str(uuid.uuid4()),
        requisition_id=requisition.id,
        candidate_id=candidate.id,
        dar_data=dar.model_dump(), # Store the minimal stub
        status="invited" # <-- NEW STATUS
    )
    session.add(db_session)
    session.commit()
    session.refresh(db_session)

    # 5. DO NOT dispatch the task. Just return.
    # (In production, we would send an email here)
    return db_session
@app.post("/api/v1/interviews/{session_uuid}/start", status_code=202)
def start_interview(
    session_uuid: str,
    session: Session = Depends(get_session)
):
    """
    Called by the candidate when they click 'Start Interview'.
    This triggers the async resume assessment.
    """
    db_session = session.exec(
        select(InterviewSession).where(InterviewSession.session_uuid == session_uuid)
    ).first()

    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")

    if db_session.status != "invited":
        # Don't let them re-start an already started/completed interview
        raise HTTPException(status_code=400, detail=f"Interview already in progress or completed.")

    # 1. Update status to "processing"
    db_session.status = "processing"
    session.add(db_session)
    session.commit()

    # 2. NOW dispatch the AI task
    start_interview_task.delay(db_session.session_uuid)

    return {"status": "processing", "message": "Interview task started."}


@app.get("/api/v1/interviews/{session_uuid}/status")
def get_interview_status(
    session_uuid: str,
    session: Session = Depends(get_session)
):
    """A lightweight endpoint for the frontend to poll."""
    db_session = session.exec(
        select(InterviewSession).where(InterviewSession.session_uuid == session_uuid)
    ).first()

    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")

    return {"status": db_session.status, "candidate_name": db_session.candidate.full_name}

def parse_safety_taxonomy(taxonomy: str) -> dict[str, str]:
    """Parses the safety taxonomy string into a dictionary."""
    category_map = {}
    lines = taxonomy.strip().split('\n')
    for line in lines:
        line = line.strip()
        if not line.startswith("S") or ":" not in line:
            continue
        parts = line.split(":", 1)
        if len(parts) == 2:
            category_map[parts[0].strip()] = parts[1].strip().rstrip('.')
    return category_map

SAFETY_CATEGORY_MAP = parse_safety_taxonomy(SAFETY_TAXONOMY)

@app.get("/api/v1/interviews/{session_uuid}/next-question")
def get_next_question(
    session_uuid: str, 
    session: Session = Depends(get_session)
):
    db_session = session.exec(
        select(InterviewSession).where(InterviewSession.session_uuid == session_uuid)
    ).first()
    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")

    dar = DAR3(**db_session.dar_data)
    coord = get_live_coordinator()

    # --- FIX for race condition ---
    last_item_status = dar.interview_log[-1].status if dar.interview_log else 'N/A'
    
    atomic_lock_condition = db_session.status == "answer_processing" and dar.interview_log and dar.interview_log[-1].status == "Pending"

    if atomic_lock_condition:
        last_item = dar.interview_log[-1]
        action = "DUPLICATE_QUESTION"
        active_tuple = (last_item.category, last_item.subtopic)
        q_text = last_item.question
        q_ctx = last_item.evidence
    else:
        action, active_tuple, q_text, q_ctx = coord.get_next_step(dar)
        db_session.dar_data = dar.model_dump()
        session.add(db_session)
        session.commit()

    if action == "SYNTHESIS":
        return {"action": "SYNTHESIS"}

    # --- NEW LOGIC for Safety Violation ---
    safety_warning = None
    if dar.interview_log and dar.interview_log[-1].status == "Answered":
        last_item = dar.interview_log[-1]
        violated_codes = last_item.result.get("input_guard_categories", [])
        if violated_codes:
            violations = [SAFETY_CATEGORY_MAP.get(code, "Unknown") for code in violated_codes]
            safety_warning = {
                "message": "Your previous answer was flagged for review.",
                "categories": violations
            }

    current_round_key = dar.meta.get("routing", {}).get("current_round", "manager")
    round_name = AGENT_NAME.get(current_round_key, "Interview")

    try:
        round_num = dar.meta.get("routing", {}).get("round_order", []).index(current_round_key) + 1
    except ValueError:
        round_num = 1

    q_id = ""
    if dar.interview_log:
        q_id = dar.interview_log[-1].q_id

    return {
        "action": action,
        "question": q_text,
        "context": q_ctx,
        "q_id": q_id,
        "category": active_tuple[0],
        "subtopic": active_tuple[1],
        "round_display_name": f"Round {round_num}: {round_name}",
        "round_key": current_round_key,
        "total_time_mins": dar.constraints.get("total_max_time_mins", 60),
        "round_time_mins": dar.constraints.get("per_round_time_mins", {}).get(current_round_key, 10),
        "interview_start_time": dar.meta.get("timestamps", {}).get("interview_start", 0),
        "round_start_time": dar.meta.get("timestamps", {}).get("round_start", 0),
        "current_round_num": round_num,
        "total_rounds": len(dar.meta.get("routing", {}).get("round_order", [])),
        "safety_warning": safety_warning
    }

@app.post("/api/v1/interviews/{session_uuid}/end-round", status_code=200)
def end_current_round(
    session_uuid: str,
    session: Session = Depends(get_session)
):
    """
    Called by the candidate to manually end a round.
    This is now a single, atomic operation that advances the round AND gets
    the next question, returning it directly. This fixes the read-after-write
    race condition.
    """
    db_session = session.exec(
        select(InterviewSession).where(InterviewSession.session_uuid == session_uuid)
    ).first()
    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")

    try:
        # 1. Load data
        dar = DAR3(**db_session.dar_data)
        coord = get_live_coordinator()

        # 2. Advance the round
        coord.force_advance_round(dar)

        # 3. Get the next question for the NEW round
        action, active_tuple, q_text, q_ctx = coord.get_next_step(dar)

        # 4. Save the final state in a single transaction
        db_session.dar_data = dar.model_dump()
        session.add(db_session)
        session.commit()
        
        # 5. Check for synthesis action (end of interview)
        if action == "SYNTHESIS":
            return {"action": "SYNTHESIS"}

        # 6. Construct and return the full question payload, just like /next-question
        current_round_key = dar.meta.get("routing", {}).get("current_round", "manager")
        round_name = AGENT_NAME.get(current_round_key, "Interview")
        try:
            round_num = dar.meta.get("routing", {}).get("round_order", []).index(current_round_key) + 1
        except ValueError:
            round_num = 1
        
        q_id = dar.interview_log[-1].q_id if dar.interview_log else ""

        return {
            "action": action,
            "question": q_text,
            "context": q_ctx,
            "q_id": q_id,
            "category": active_tuple[0],
            "subtopic": active_tuple[1],
            "round_display_name": f"Round {round_num}: {round_name}",
            "round_key": current_round_key,
            "total_time_mins": dar.constraints.get("total_max_time_mins", 60),
            "round_time_mins": dar.constraints.get("per_round_time_mins", {}).get(current_round_key, 10),
            "interview_start_time": dar.meta.get("timestamps", {}).get("interview_start", 0),
            "round_start_time": dar.meta.get("timestamps", {}).get("round_start", 0),
            "current_round_num": round_num,
            "total_rounds": len(dar.meta.get("routing", {}).get("round_order", []))
        }

    except Exception as e:
        # On failure, rollback any changes and raise an error
        session.rollback()
        logging.error(f"Failed to end round and get next question: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to end round: {str(e)}")

@app.post("/api/v1/interviews/{session_uuid}/end-interview", status_code=200)
def end_interview(
    session_uuid: str,
    session: Session = Depends(get_session)
):
    """
    Called by the candidate to manually end the entire interview.
    """
    db_session = session.exec(
        select(InterviewSession).where(InterviewSession.session_uuid == session_uuid)
    ).first()
    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")

    db_session.status = "completed"
    session.add(db_session)
    session.commit()

    return {"status": "completed", "message": "Interview ended successfully."}

@app.post("/api/v1/interviews/{session_uuid}/answer")
def submit_answer(
    session_uuid: str, 
    answer: AnswerCreate,
    session: Session = Depends(get_session)
):
    db_session = session.exec(
        select(InterviewSession).where(InterviewSession.session_uuid == session_uuid)
    ).first()
    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")
        
    if db_session.status not in ["started", "answer_processing"]:
        raise HTTPException(status_code=400, detail=f"Interview not in a state to accept answers. Status is {db_session.status}")

    # --- FIX: Set status to answer_processing ---
    db_session.status = "answer_processing"
    session.add(db_session)
    session.commit()

    # Dispatch the ASYNC task to process the answer
    process_answer_task.delay(
        session_uuid=session_uuid,
        answer_text=answer.answer_text,
        q_id=answer.q_id, # <-- PASS Q_ID
        category=answer.category,
        subtopic=answer.subtopic,
        is_follow_up=answer.is_follow_up,
        context=answer.context,
        question=answer.question
    )

    return {"status": "processing"}

@app.get("/api/v1/reports/{session_uuid}")
def get_report(session_uuid: str, session: Session = Depends(get_session)):
    db_session = session.exec(
        select(InterviewSession).where(InterviewSession.session_uuid == session_uuid)
    ).first()
    if not db_session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    dar = DAR3(**db_session.dar_data)
    coord = get_live_coordinator()

    # If synthesis isn't done, run it now.
    if not dar.synthesis.final_score:
        dar = coord.synthesize(dar)
        # Save the synthesized data
        db_session.dar_data = dar.model_dump()
        session.add(db_session)
        session.commit()

    return dar

# --- Voice I/O Endpoints ---

class TTSRequest(SQLModel):
    text: str

@app.post("/api/v1/tts")
async def get_speech_from_text(
    tts_request: TTSRequest = Body(...)
):
    """
    Proxies a text-to-speech request to the Piper server.
    """
    try:
        audio_bytes = get_tts_audio(
            text=tts_request.text,
            tts_url=DEFAULT_TTS_URL
        )
        return StreamingResponse(io.BytesIO(audio_bytes), media_type="audio/wav")

    except TTSError as e:
        raise HTTPException(status_code=500, detail=f"TTS server failed: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected TTS error: {e}")


@app.post("/api/v1/asr")
async def get_text_from_speech(
    file: UploadFile = File(...)
):
    """
    Proxies an audio file to the Whisper ASR server.
    Uses the refactored asr_utils.
    """
    try:
        audio_bytes = await file.read()

        transcription = transcribe_audio(
            audio_bytes=audio_bytes,
            asr_url=DEFAULT_ASR_URL
        )

        return {"transcription": transcription}

    except ASRError as e:
        raise HTTPException(status_code=500, detail=f"ASR server failed: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected ASR error: {e}")
    # --- END TEMPORARY REFACTOR ---