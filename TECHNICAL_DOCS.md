# CertusHire Technical Documentation

## 1. Project Overview

CertusHire is an AI-powered platform designed to automate and enhance the technical interview process. It replaces traditional initial screening with a dynamic, multi-agent AI system that assesses candidates, conducts interactive voice/text interviews, and generates detailed "Hype vs. Reality" reports.

Key features include:
- **Recruiter Portal**: For managing job requisitions and viewing candidate pipelines.
- **Candidate Portal**: An interactive interface for taking the AI interview.
- **Hiring Manager Portal**: A dashboard for viewing detailed assessment reports.
- **Multi-Agent AI**: A sophisticated system of AI agents (Coordinator, Architect, Interviewers, Evaluator) that drive the interview process.

## 2. Architecture

### System Architecture

```mermaid
graph TD
    Client["Client (React/Vite)"] <-->|HTTP/REST| API["FastAPI Backend"]
    API <-->|SQLModel| DB[("PostgreSQL")]
    API -->|Async Task| Broker["RabbitMQ"]
    Broker -->|Consume| Worker["Celery Worker"]
    Worker <-->|LLM/RAG| AI_Services["AI Services"]
    
    subgraph AI_Services
        LLM["Llama.cpp / OpenAI"]
        ASR["Whisper.cpp"]
        TTS["Piper"]
    end
```

### AI Agent Workflow

```mermaid
sequenceDiagram
    participant C as Candidate
    participant Coord as Coordinator
    participant Arch as Architect
    participant Int as Interviewer (Mgr/Snr/Exp)
    participant Eval as Evaluator
    participant RAG as Knowledge Base

    C->>Coord: Start Interview
    Coord->>Arch: Analyze JD & CV
    Arch-->>Coord: Interview Plan (Categories & Subtopics)
    
    loop Interview Rounds
        Coord->>Int: Generate Question
        Int-->>C: Ask Question
        C-->>Int: Answer
        Int->>Eval: Evaluate Answer
        Eval->>RAG: Retrieve Context
        RAG-->>Eval: Context Snippets
        Eval-->>Coord: Score & Rationale
    end

    Coord->>Coord: Synthesize Final Report
```

## 3. Tech Stack

### Backend
- **Framework**: FastAPI (Python 3.10+)
- **Asynchronous Processing**: Celery
- **Message Broker**: RabbitMQ
- **Database**: PostgreSQL 15
- **ORM**: SQLModel (SQLAlchemy + Pydantic)
- **Authentication**: OAuth2 with JWT (Passlib, Python-Jose)

### Frontend
- **Framework**: React 18 (TypeScript)
- **Build Tool**: Vite
- **Routing**: React Router DOM
- **State Management**: React Context API
- **Styling**: Vanilla CSS (Modular)
- **HTTP Client**: Axios

### AI & ML
- **LLM Orchestration**: Custom `Coordinator` class
- **LLM Provider**: OpenAI-compatible API (e.g., `llama.cpp`)
- **ASR (Speech-to-Text)**: `whisper.cpp`
- **TTS (Text-to-Speech)**: `piper`
- **RAG**: Custom `KBIndex` using vector embeddings

### Infrastructure
- **Containerization**: Docker & Docker Compose

## 4. Setup & Installation

### Prerequisites
- Docker & Docker Compose
- Node.js (for local frontend dev)
- Python 3.10+ (for local backend dev)
- Running instances of AI services (`llama.cpp`, `whisper.cpp`, `piper`)

### Environment Configuration
Create a `.env` file in the root directory:

```ini
# Database
DATABASE_URL=postgresql://certus:certus@db:5432/certushire

# RabbitMQ
BROKER_URL=amqp://certus:certus@broker:5672/
CELERY_BACKEND=rpc://

# AI Services
LLM_BASE_URL=http://host.docker.internal:8080/v1
ASR_URL=http://host.docker.internal:2022/v1/audio/transcriptions
TTS_URL=http://host.docker.internal:5000

# Security
SECRET_KEY=your_secret_key_here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

### Running with Docker
1. **Build and Start**:
   ```bash
   docker-compose up -d --build
   ```
2. **Access**:
   - Frontend: `http://localhost:5173`
   - Backend Docs: `http://localhost:8000/docs`
   - RabbitMQ UI: `http://localhost:15672`

## 5. Backend Details

### Key Components
- **`app/main.py`**: Entry point for the FastAPI application. Defines endpoints and lifecycle management.
- **`app/worker.py`**: Celery worker definitions for async tasks (`start_interview_task`, `process_answer_task`).
- **`app/certus_coordinator.py`**: The brain of the operation. Manages the state machine of the interview.
- **`app/certus_models.py`**: SQLModel database definitions.
- **`app/certus_hire_schemas.py`**: Pydantic schemas for the `DAR3` (Detailed Assessment Report) object.

### API Structure
- **/api/v1/auth**: Login and registration.
- **/api/v1/requisitions**: CRUD for job requisitions.
- **/api/v1/interviews**: Interview session management.
- **/api/v1/asr** & **/api/v1/tts**: Proxies for voice services.

## 6. Frontend Details

### Key Pages
- **`RecruiterDashboard`**: Main view for recruiters to manage jobs.
- **`RequisitionDetails`**: Detailed view of a job and its candidates.
- **`CandidatePortal`**: The interview interface. Handles voice recording and text input.
- **`HMReport`**: The "Hiring Manager" report showing the final assessment.

### Routing
- Public: `/login`, `/candidate-login`, `/candidate/:sessionId`
- Protected: `/recruiter`, `/hm/:sessionId`

## 7. Database Schema

The database uses a relational model with a JSONB column for storing the complex interview state.

- **User**: Recruiter accounts (`email`, `hashed_password`, `role`).
- **Requisition**: Job postings (`title`, `jd_text`, `owner_id`).
- **Candidate**: Candidate info (`email`, `full_name`, `cv_text`).
- **InterviewSession**: Links a Candidate to a Requisition.
    - `session_uuid`: Unique ID for the session.
    - `status`: `invited`, `started`, `completed`, etc.
    - `dar_data`: **JSONB** column storing the entire `DAR3` object (interview log, scores, etc.).

## 8. AI System Deep Dive

The AI logic is encapsulated in the `Coordinator` class (`certus_coordinator.py`).

### The DAR3 Object
The `DAR3` (Detailed Assessment Report v3) is the central data structure. It contains:
- **Meta**: Timestamps, routing info.
- **Inputs**: JD and CV text.
- **Categories**: The interview plan generated by the Architect.
- **Interview Log**: A chronological record of Q&A.
- **Synthesis**: Final scores and summaries.

### Agents
1. **Resume Assessor**: Scores the CV against the JD before the interview starts.
2. **Architect**: Generates a structured interview plan (Categories & Subtopics) based on the JD.
3. **Interviewers**:
    - **Manager**: Behavioral/Cultural fit.
    - **Senior**: System design/Practical.
    - **Expert**: Deep technical/Theoretical.
4. **Evaluator**: Grades answers using a rubric and RAG context.
5. **Output Guard**: Checks AI-generated text for safety violations.

### RAG (Retrieval-Augmented Generation)
- Technical documents are indexed in a vector store (`KBIndex`).
- For "Senior" and "Expert" questions, the Evaluator retrieves relevant snippets to fact-check candidate answers.
