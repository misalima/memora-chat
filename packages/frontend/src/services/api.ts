import axios from 'axios';
import { handleUnauthorized } from './auth/session';

const api = axios.create({
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? '';
      if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
        handleUnauthorized();
      }
    }
    if (
      axios.isAxiosError(error) &&
      error.code === 'ECONNABORTED' &&
      error.message.includes('timeout')
    ) {
      console.error('Request timeout - a resposta demorou muito');
      const timeoutMessage =
        'O servidor demorou muito para responder. Tente novamente.';
      error.message = timeoutMessage;
      const data =
        error.response?.data && typeof error.response.data === 'object'
          ? error.response.data
          : {};
      if (error.response) {
        error.response.data = { ...data, message: timeoutMessage };
      }
      return Promise.reject(error);
    }
    return Promise.reject(error);
  },
);

export default api;
