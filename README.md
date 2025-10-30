# CertusHire

A web application for conducting interviews with candidates. It uses a combination of a React frontend, a Python backend, and several AI services for transcription, text-to-speech, and language modeling.

## Features

- Recruiter dashboard to manage requisitions and candidates.
- Candidate portal for taking interviews.
- AI-powered interview process with ASR, TTS, and LLM.
- Detailed interview reports.

## Architecture

- **Frontend:** React, TypeScript, Vite
- **Backend:** Python, FastAPI, Celery, SQLAlchemy
- **Database:** PostgreSQL
- **Message Broker:** RabbitMQ
- **AI Services:**
    - Llama.cpp for LLM
    - Whisper.cpp for ASR
    - Piper for TTS

## How to run

1.  **Prerequisites:**
    - Docker
    - Docker Compose
    - Python
    - Node.js
2.  **Configuration:**
    - Create a `.env` file.
    - Make sure the AI services (Llama.cpp, Whisper.cpp, Piper) are running on the host machine and accessible from the Docker containers.
3.  **Installation:**
    - Run `docker-compose up -d --build` to build and start the services.
4.  **Access:**
    - Frontend: `http://localhost:5173`
    - Backend API: `http://localhost:8000`
    - RabbitMQ Management UI: `http://localhost:15672`
