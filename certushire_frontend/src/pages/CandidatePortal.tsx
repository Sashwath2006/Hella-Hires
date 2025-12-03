// file: certushire_frontend/src/pages/CandidatePortal.tsx

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient, endInterview } from '../api';
import { useReactMediaRecorder } from 'react-media-recorder';
import SpeakingIndicator from '../components/SpeakingIndicator';
import { InterviewTimer } from '../components/InterviewTimer'; // <-- IMPORT TIMER
import './CandidatePortal.css';

// --- State Types ---
type InterviewStatus = "LOADING" | "WELCOME" | "PROCESSING_INTAKE" | "QUESTION" | "PROCESSING" | "COMPLETED" | "ERROR";

// This now holds all the new data from the API
interface Question {
  action: string;
  question: string;
  context: any[];
  q_id: string;
  category: string;
  subtopic: string;
  round_display_name: string;
  round_key: string;
  total_time_mins: number;
  round_time_mins: number;
  interview_start_time: number;
  round_start_time: number;
  current_round_num: number;
  total_rounds: number;
  safety_warning: {
    message: string;
    categories: string[];
  } | null;
}

// --- Component ---
export function CandidatePortal() {
  const { sessionId } = useParams<{ sessionId: string }>();

  const [status, setStatus] = useState<InterviewStatus>("LOADING");
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [inputMode, setInputMode] = useState<"TYPE" | "SPEAK">("TYPE");
  const [candidateName, setCandidateName] = useState<string | null>(null);
  const [isTtsPlaying, setIsTtsPlaying] = useState(false);
  const [safetyWarning, setSafetyWarning] = useState<{ message: string; categories: string[] } | null>(null);

  const [questionAudio, setQuestionAudio] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const {
    status: recordStatus,
    startRecording,
    stopRecording,
    mediaBlobUrl,
    clearBlobUrl,
  } = useReactMediaRecorder({ audio: true, blobPropertyBag: { type: 'audio/wav' } });

  // --- API Functions ---

  const fetchNextQuestion = async () => {
    setStatus("PROCESSING");
    setError(null);
    setQuestionAudio(null);
    clearBlobUrl();

    try {
      const response = await apiClient.get<Question>(
        `/interviews/${sessionId}/next-question`
      );

      if (response.data.action === "SYNTHESIS") {
        setStatus("COMPLETED");
        setQuestion(null);
      } else {
        setQuestion(response.data);
        if (response.data.safety_warning) {
          setSafetyWarning(response.data.safety_warning);
        } else {
          setSafetyWarning(null);
        }
        setAnswerText("");
        setStatus("QUESTION");
        fetchTTS(response.data.question);
      }
    } catch (err: any) {
      setError(`Failed to fetch next question: ${err.message}`);
      setStatus("ERROR");
    }
  };

  const handleStartInterview = async () => {
    if (!sessionId) return;
    setStatus("PROCESSING_INTAKE");
    setError(null);
    try {
      const response = await apiClient.post<{ status: string, message: string }>(`/interviews/${sessionId}/start`);
      if (response.data.status) { // if the response contains status, it means the API returned the status
        pollForBackendStatus();
      }
    } catch (err: any) {
      setError(`Failed to start interview: ${err.message}`);
      setStatus("ERROR");
    }
  };

  const pollForBackendStatus = async () => {
    if (!sessionId) return;
    try {
      const response = await apiClient.get<{ status: string, candidate_name?: string }>(`/interviews/${sessionId}/status`);
      const newStatus = response.data.status;
      if (response.data.candidate_name) {
        setCandidateName(response.data.candidate_name);
      }

      if (newStatus === "started") {
        fetchNextQuestion();
      } else if (newStatus === "processing" || newStatus === "answer_processing") {
        // Keep polling if the intake is processing OR an answer is processing
        setTimeout(pollForBackendStatus, 2000);
      } else if (newStatus === "invited") {
        setStatus("WELCOME");
      } else if (newStatus === "completed") {
        setStatus("COMPLETED");
      } else {
        setError("An unexpected error occurred. Please contact support.");
        setStatus("ERROR");
      }
    } catch (err: any) {
      setError(`Failed to get interview status: ${err.message}`);
      setStatus("ERROR");
    }
  };
  const fetchTTS = async (text: string) => {
    try {
      const response = await apiClient.post(
        '/tts',
        { text: text },
        { responseType: 'blob' }
      );
      const audioBlob = new Blob([response.data], { type: 'audio/wav' });
      const audioUrl = URL.createObjectURL(audioBlob);
      setQuestionAudio(audioUrl);
    } catch (err) {
      console.error("TTS failed:", err);
    }
  };

  const handleTranscribe = async () => {
    if (!mediaBlobUrl) return;
    setStatus("PROCESSING");
    try {
      const audioBlob = await fetch(mediaBlobUrl).then(res => res.blob());
      const formData = new FormData();
      formData.append("file", audioBlob, "audio.wav");
      const response = await apiClient.post(
        '/asr',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      setAnswerText(response.data.transcription || "");
      setInputMode("TYPE");
      setStatus("QUESTION");
    } catch (err: any) {
      setError(`ASR failed: ${err.message}`);
      setStatus("ERROR");
    }
  };

  const submitAnswer = async () => {
    if (!question) return;
    setStatus("PROCESSING");
    setError(null);
    try {
      await apiClient.post(
        `/interviews/${sessionId}/answer`,
        {
          answer_text: answerText,
          q_id: question.q_id, // <-- ADDED
          category: question.category, // We still send this internal data
          subtopic: question.subtopic, // We still send this
          is_follow_up: question.action === "FOLLOW_UP",
          question: question.question,
          context: question.context
        }
      );
      // --- FIX: Start polling for the answer to be processed ---
      pollForBackendStatus();

    } catch (err: any) {
      setError(`Failed to submit answer: ${err.message}`);
      setStatus("ERROR");
    }
  };

  const handleEndRound = async () => {
    if (!sessionId) return;
    setStatus("PROCESSING");
    setError(null);
    setQuestionAudio(null);
    clearBlobUrl();

    try {
      // The /end-round endpoint now directly returns the next question or a synthesis action
      const response = await apiClient.post<Question>(
        `/interviews/${sessionId}/end-round`
      );

      if (response.data.action === "SYNTHESIS") {
        setStatus("COMPLETED");
        setQuestion(null);
      } else {
        setQuestion(response.data);
        setAnswerText("");
        setStatus("QUESTION");
        fetchTTS(response.data.question);
      }
    } catch (err: any) {
      setError(`Failed to end round: ${err.message}`);
      setStatus("ERROR");
    }
  };

  const handleEndInterview = async () => {
    if (!sessionId) return;
    if (window.confirm("Are you sure you want to end the interview?")) {
      setStatus("PROCESSING");
      try {
        await endInterview(sessionId);
        setStatus("COMPLETED");
      } catch (err: any) {
        setError(`Failed to end interview: ${err.message}`);
        setStatus("ERROR");
      }
    }
  };

  // --- Effects ---
  useEffect(() => {
    if (sessionId) {
      setStatus("LOADING");
      pollForBackendStatus();
    }
  }, [sessionId]);

  useEffect(() => {
    if (questionAudio && audioRef.current) {
      const audioElement = audioRef.current;
      const onPlay = () => setIsTtsPlaying(true);
      const onEnd = () => setIsTtsPlaying(false);

      audioElement.addEventListener('play', onPlay);
      audioElement.addEventListener('ended', onEnd);
      audioElement.addEventListener('pause', onEnd);

      audioElement.play().catch(e => console.warn("Audio autoplay blocked:", e));

      return () => {
        audioElement.removeEventListener('play', onPlay);
        audioElement.removeEventListener('ended', onEnd);
        audioElement.removeEventListener('pause', onEnd);
      };
    }
  }, [questionAudio]);

  const INTAKE_STEPS = [
    "Parsing your resume...",
    "Analyzing key skills and experience...",
    "Aligning your profile with the job description...",
    "Customizing interview questions...",
    "Finalizing interview structure...",
  ];

  const IntakeProgress = () => {
    const [currentStep, setCurrentStep] = useState(0);

    useEffect(() => {
      const timer = setInterval(() => {
        setCurrentStep(prevStep => {
          if (prevStep < INTAKE_STEPS.length) {
            return prevStep + 1;
          }
          return prevStep;
        });
      }, 3000); // Adjust timing as needed

      return () => clearInterval(timer);
    }, []);

    return (
      <div className="intake-progress-container">
        <h2 className="intake-title">Preparing Your Interview</h2>
        <ul className="intake-steps-list">
          {INTAKE_STEPS.map((step, index) => {
            const isCompleted = index < currentStep;
            const isInProgress = index === currentStep;

            return (
              <li key={index} className={`intake-step ${isCompleted ? 'completed' : ''}`}>
                <div className="step-icon">
                  {isCompleted ? '✓' : isInProgress ? <div className="spinner"></div> : ''}
                </div>
                <span>{step}</span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  // --- Render Functions ---
  const renderContent = () => {
    if (status === "ERROR") {
      return (
        <SpeakingIndicator isPlaying={false}>
          <div className="interview-card">
            <h2>An Error Occurred</h2>
            <p className="error-message">{error}</p>
            <button onClick={handleStartInterview}>Try Again</button>
          </div>
        </SpeakingIndicator>
      );
    }

    if (status === "LOADING" || status === "PROCESSING") {
      let message = "Loading...";
      if (status === "PROCESSING") message = "Processing answer...";
      return <div className="loader">{message}</div>;
    }

    if (status === "PROCESSING_INTAKE") {
      return <IntakeProgress />;
    }

    if (status === "WELCOME") {
      return (
        <SpeakingIndicator isPlaying={false}>
          <div className="interview-card">
            <h2>Welcome{candidateName ? `, ${candidateName}` : ""} to the Interview</h2>
            <p>This is an automated interview for the position.</p>
            <p>When you are ready, click "Start Interview" to begin.</p>
            <p><strong>Session ID:</strong> {sessionId}</p>
            <button onClick={handleStartInterview} className="btn btn-primary start-interview-btn">Start Interview</button>
          </div>
        </SpeakingIndicator>
      );
    }

    if (status === "COMPLETED") {
      return (
        <SpeakingIndicator isPlaying={false}>
          <div className="interview-card">
            <h2>Thank You!</h2>
            <p>Your interview is complete. The hiring team will be in touch with the next steps.</p>
          </div>
        </SpeakingIndicator>
      );
    }

    if (status === "QUESTION" && question) {
      return (
        <SpeakingIndicator isPlaying={isTtsPlaying}>
          <div className="interview-card">

            {/* --- NEW HEADER --- */}
            <div className="interview-header">
              <div className="round-name">{question.round_display_name}</div>
              {question.total_rounds > 0 && (
                <div className="interview-progress">
                  Round {question.current_round_num} of {question.total_rounds}
                </div>
              )}
              <InterviewTimer
                startTime={question.round_start_time}
                durationMins={question.round_time_mins}
              />
            </div>

            {safetyWarning && (
              <div className="safety-warning">
                <p><strong>{safetyWarning.message}</strong></p>
                <ul>
                  {safetyWarning.categories.map((category, index) => (
                    <li key={index}>{category}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="question-text">
              <p>{question.question}</p>.
            </div>

            {questionAudio && (
              <audio ref={audioRef} src={questionAudio} controls className="question-audio" />
            )}

            <div className="answer-mode-toggle">
              <button
                onClick={() => setInputMode("TYPE")}
                className={inputMode === "TYPE" ? 'active' : ''}
              >
                Type
              </button>
              <button
                onClick={() => setInputMode("SPEAK")}
                className={inputMode === "SPEAK" ? 'active' : ''}
              >
                Speak
              </button>
            </div>

            {inputMode === "TYPE" ? (
              <textarea
                className="answer-textarea"
                rows={8}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Type your answer here, or use 'Speak' mode..."
              />
            ) : (
              <div className="speak-controls">
                <p>Recording Status: <strong>{recordStatus}</strong></p>
                <button onClick={startRecording} disabled={recordStatus === "recording"}>
                  Start Recording
                </button>
                <button onClick={stopRecording} disabled={recordStatus !== "recording"}>
                  Stop Recording
                </button>
                {mediaBlobUrl && (
                  <div className="audio-playback">
                    <audio src={mediaBlobUrl} controls />
                    <button onClick={handleTranscribe} className="btn btn-secondary transcribe-btn">
                      Transcribe
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* --- NEW BUTTON BAR --- */}
            <div className="action-bar">
              <button className="btn btn-secondary" onClick={() => alert("This will notify a human recruiter.")}>
                Request Help (HITL)
              </button>
              <div className="main-actions">
                <button className="btn btn-secondary" onClick={handleEndRound}>
                  Finish Round & Go to Next
                </button>
                <button className="btn btn-danger" onClick={handleEndInterview}>
                  End Interview
                </button>
                <button
                  className="btn btn-primary submit-answer-btn"
                  onClick={submitAnswer}
                  disabled={(!answerText && inputMode === "TYPE") || status !== "QUESTION"}
                >
                  Submit Answer
                </button>
              </div>
            </div>
          </div>
        </SpeakingIndicator>
      );
    }

    return null;
  };

  return (
    <div className="candidate-portal-container">
      {renderContent()}
    </div>
  );
}