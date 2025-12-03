// file: certushire_frontend/src/pages/CandidateLoginPage.tsx

import { useState } from 'react';
import { apiClient } from '../api';
import { useNavigate } from 'react-router-dom';
import { AxiosError } from 'axios';
import './LoginPage.css'; // We can reuse the same styles

export function CandidateLoginPage() {
  const [email, setEmail] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await apiClient.post(
        '/candidate-login',
        {
          email: email,
          access_code: accessCode
        }
      );

      const { session_uuid } = response.data;
      // Success! Redirect to the specific interview
      navigate(`/candidate/${session_uuid}`);

    } catch (err) {
      const axiosError = err as AxiosError;
      if (axiosError.response?.status === 401) {
        setError('Invalid email or access code.');
      } else {
        setError('Login failed. Please try again.');
      }
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <form className="login-form" onSubmit={handleSubmit}>
        <h2>Candidate Portal</h2>
        <p className="candidate-intro">
          Please enter your email and the access code provided by your recruiter to begin your interview session.
        </p>

        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="candidate@example.com"
          />
        </div>

        <div className="form-group">
          <label htmlFor="code">Access Code</label>
          <input
            id="code"
            type="text"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
            placeholder="e.g., AB12-CD34"
            required
          />
        </div>

        {error && <p className="error-message">{error}</p>}

        <button type="submit" className="login-btn" disabled={loading}>
          {loading ? 'Verifying...' : 'Start Interview'}
        </button>
      </form>
    </div>
  );
}