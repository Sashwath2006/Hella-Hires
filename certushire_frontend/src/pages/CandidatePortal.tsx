// file: certushire_frontend/src/pages/CandidatePortal.tsx

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient } from '../api';
import { useReactMediaRecorder } from 'react-media-recorder';
import './CandidatePortal.css';

// --- State Types ---
type InterviewStatus = "LOADING" | "WELCOME" | "PROCESSING_INTAKE" | "QUESTION" | "PROCESSING" | "COMPLETED" | "ERROR";

interface Question {
  action: string;
  category: string;
  subtopic: string;
  question: string;
  is_follow_up: boolean;
  context: any[];
}

// --- Component ---
export function CandidatePortal() {
  const { sessionId } = useParams<{ sessionId: string }>();
  
  // --- Interview State ---
  const [status, setStatus] = useState<InterviewStatus>("LOADING");
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [inputMode, setInputMode] = useState<"TYPE" | "SPEAK">("TYPE");
  
  // --- Audio State ---
  const [questionAudio, setQuestionAudio] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const {
    status: recordStatus,
    startRecording,
    stopRecording,
    mediaBlobUrl,
    clearBlobUrl,
  } = useReactMediaRecorder({ audio: true, blobPropertyBag: { type: 'audio/wav' } });

  // --- Core API Functions ---

  const fetchNextQuestion = async () => {
    setStatus("PROCESSING"); // Show processing while we get next Q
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
        setAnswerText("");
        setStatus("QUESTION");
        // Now, fetch the audio for the new question
        fetchTTS(response.data.question);
      }
    } catch (err: any) {
      setError(`Failed to fetch next question: ${err.message}`);
      setStatus("ERROR");
    }
  };

  const handleStartInterview = async () => {
    if (!sessionId) return;
    
    setStatus("PROCESSING_INTAKE"); // Show "Preparing..."
    setError(null);
    
    try {
      // 1. Call the new /start endpoint
      await apiClient.post(`/interviews/${sessionId}/start`);
      
      // 2. Now, start polling for the status to change
      pollForStatus();
      
    } catch (err: any) {
      setError(`Failed to start interview: ${err.message}`);
      setStatus("ERROR");
    }
  };

  // 3. Add the new polling function
  const pollForStatus = async () => {
    if (!sessionId) return;
    
    try {
      const response = await apiClient.get(`/interviews/${sessionId}/status`);
      const status = response.data.status;
      
      if (status === "started") {
        // Success! The AI is ready. Fetch the first question.
        fetchNextQuestion();
      } else if (status === "processing" || status === "invited") {
        // Not ready yet, poll again in 2 seconds
        setTimeout(pollForStatus, 2000);
      } else {
        // Something went wrong (e.g., status is "failed")
        setError("Failed to prepare the interview. Please contact support.");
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
        { responseType: 'blob' } // Get audio as a blob
      );
      const audioBlob = new Blob([response.data], { type: 'audio/wav' });
      const audioUrl = URL.createObjectURL(audioBlob);
      setQuestionAudio(audioUrl);
    } catch (err) {
      console.error("TTS failed:", err);
      // Non-blocking, the user can still read the text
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
      setInputMode("TYPE"); // Switch to text mode so they can edit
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
          category: question.category,
          subtopic: question.subtopic,
          is_follow_up: question.action === "FOLLOW_UP"
        }
      );
      fetchNextQuestion(); // Success! Get the next question.
    } catch (err: any) {
      setError(`Failed to submit answer: ${err.message}`);
      setStatus("ERROR");
    }
  };

  // --- Effects ---
  useEffect(() => {
    if (sessionId) {
      setStatus("WELCOME"); // Just show the welcome screen
    }
  }, [sessionId]);

  // Autoplay TTS audio when it loads
  useEffect(() => {
    if (questionAudio && audioRef.current) {
      audioRef.current.play().catch(e => console.warn("Audio autoplay blocked:", e));
    }
  }, [questionAudio]);

  // --- Render Functions ---

  const renderContent = () => {
    if (status === "ERROR") {
      return (
        <div className="interview-card">
          <h2>An Error Occurred</h2>
          <p className="error-message">{error}</p>
          <button onClick={handleStartInterview}>Try Again</button>
        </div>
      );
    }

    if (status === "LOADING" || status === "PROCESSING" || status === "PROCESSING_INTAKE") {
      let message = "Loading...";
      if (status === "PROCESSING") message = "Processing answer...";
      if (status === "PROCESSING_INTAKE") message = "Preparing your interview, please wait...";
      return <div className="loader">{message}</div>;
    }

    if (status === "WELCOME") {
      return (
        <div className="interview-card">
          <h2>Welcome to the Interview</h2>
          <p>This is an automated interview for the position.</p>
          <p>When you are ready, click "Start Interview" to begin.</p>
          <p><strong>Session ID:</strong> {sessionId}</p>
          <button onClick={handleStartInterview} className="start-interview-btn">Start Interview</button>
        </div>
      );
    }

    if (status === "COMPLETED") {
      return (
        <div className="interview-card">
          <h2>Thank You!</h2>
          <p>Your interview is complete. The hiring team will be in touch with the next steps.</p>
        </div>
      );
    }

    if (status === "QUESTION" && question) {
      return (
        <div className="interview-card">
          <div className="question-header">
            <span>Category: {question.category}</span>
            <span>Topic: {question.subtopic}</span>
          </div>
          
          <div className="question-text">
            <p>{question.question}</p>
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
                  <button onClick={handleTranscribe} className="transcribe-btn">
                    Transcribe
                  </button>
                </div>
              )}
            </div>
          )}

          <button 
            className="submit-answer-btn" 
            onClick={submitAnswer}
            disabled={(!answerText && inputMode === "TYPE") || status !== "QUESTION"}
          >
            Submit Answer
          </button>
        </div>
      );
    }
    
    return null; // Default case
  };

  return (
    <div className="candidate-portal-container">
      {renderContent()}
    </div>
  );
}