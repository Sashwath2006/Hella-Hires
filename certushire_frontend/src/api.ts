import axios from 'axios';

export const apiClient = axios.create({
  baseURL: '/api/v1',
});

export const setAuthToken = (token: string | null) => {
  if (token) {
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common['Authorization'];
  }
};

export const endInterview = (sessionId: string) => {
  return apiClient.post(`/interviews/${sessionId}/end-interview`);
};
