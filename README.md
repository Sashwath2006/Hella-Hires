# CertusHire

A full-stack, AI-powered platform for conducting, scoring, and analyzing candidate interviews. It replaces traditional screening with a multi-agent AI system that assesses candidates, conducts a dynamic interview, and generates a "Hype vs. Reality" report comparing resume claims to demonstrated knowledge.

This application is a conversion of a Streamlit prototype into a scalable, service-oriented web application.

## Features

- **Recruiter Portal:** Secure login to create job requisitions, invite candidates via unique access codes, and monitor the interview pipeline in real-time.
- **Candidate Portal:** A professional, interactive interface for candidates to log in and complete their AI-driven interview using voice (ASR/TTS) or text.
- **Hiring Manager Portal:** A read-only dashboard featuring the "Hype vs. Reality" report, skills radar charts, and detailed interview transcripts.
- **Asynchronous AI:** All heavy AI processing (resume analysis, answer evaluation) is handled by background workers, ensuring a fast, responsive UI.

## AI Architecture

The "brain" of CertusHire is a multi-agent system based on the logic from `certus_coordinator.py`. This system operates in several phases:

1.  **Resume Assessment (The "Hype")**
    When an interview is started, an AI agent first analyzes the candidate's CV against the Job Description. It generates a `ResumeAssessment` object, scoring the candidate on multiple pillars (e.g., "Technical Alignment", "Deployment Readiness") to create an initial "Suitability Index".

2.  **Evaluation Architect**
    A separate AI agent, the "Architect," reads the JD and CV to dynamically create a multi-round interview plan. It generates the categories, subtopics, and scoring rubrics for the interview, assigning each topic to a specific AI persona (Manager, Senior, Expert).

3.  **Multi-Persona Interview (The "Reality")**
    The candidate is interviewed by three distinct AI agents, each with its own system prompt and goals:
    * **ManagerInterviewer:** Asks behavioral and cultural-fit questions.
    * **SeniorDS_Interviewer:** Asks practical, system-design, and trade-off questions.
    * **ExpertDS_Interviewer:** Asks deep, theoretical, and mathematical questions.

4.  **RAG-Powered Evaluation**
    Each answer is graded by an "Evaluator" agent. For technical questions, this agent uses Retrieval-Augmented Generation (RAG). The candidate's answer is checked against a knowledge base (from `rag/`) built from technical documents to assess its factual accuracy.

5.  **Safety Guards**
    All AI-generated questions (`output_guard_check_llm`) and candidate-provided answers (`input_guard_llm`) are passed through a dedicated safety module to check against a detailed safety taxonomy, preventing harmful content and redacting PII.

6.  **Synthesis (The Final Report)**
    When the interview is complete, a `synthesize` function aggregates all data into the `Synthesis` object. It calculates the final interview score and the **Performance Gap**—the difference between the "Hype" (resume score) and the "Reality" (interview score).

This entire process and all its artifacts are stored in a single `DAR3` (Detailed Assessment Report) JSON object in the database.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, React Router, Axios, Recharts
- **Backend:** Python, FastAPI, Celery
- **Database:** PostgreSQL (with SQLModel as the ORM)
- **Message Broker:** RabbitMQ
- **Security:** JWT (via `passlib` and `python-jose`)
- **Containerization:** Docker & Docker Compose

### AI Services
- **LLM (Language Model):** `llama.cpp` (or any OpenAI-compatible API)
- **ASR (Speech-to-Text):** `whisper.cpp` (or compatible API)
- **TTS (Text-to-Speech):** `piper` (or compatible API)

## How to run

1.  **Prerequisites:**
    * Docker & Docker Compose
    * Node.js (for frontend)
    * Python (for backend)
    * Running instances of `llama.cpp`, `whisper.cpp`, and `piper` accessible to Docker.

2.  **Configuration:**
    * Create a `.env` file in the root directory. Use `.env.example` as a template (if one exists) or see `docker-compose.yml` for required variables.
    * Update the `.env` file with your database credentials, secret key, and the URLs for your AI services (e.g., `LLM_BASE_URL=http://host.docker.internal:8080/v1`).
    * **Crucial:** Your AI services *must* be running with `--host 0.0.0.0` to be accessible from inside the Docker containers.

3.  **Installation & Launch (Dev Mode):**
    * Run `docker-compose up -d --build` to build and start all services with hot-reloading.

4.  **Installation & Launch (Prod Mode):**
    * Run `docker-compose -f docker-compose.prod.yml up -d --build` to build optimized production images and serve them.

5.  **Access:**
    * **Development:** `http://localhost:5173`
    * **Production:** `http://localhost` (or port 80)
    * **Backend API:** `http://localhost:8000/docs`
    * **RabbitMQ Management:** `http://localhost:15672` (user/pass from `.env`)