import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('wc_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 - auto-logout
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('wc_token');
      localStorage.removeItem('wc_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
};

// Matches
export const matchesAPI = {
  getAll: (params) => api.get('/matches', { params }),
  getOne: (id) => api.get(`/matches/${id}`),
  updateScore: (id, data) => api.put(`/matches/${id}/score`, data),
  create: (data) => api.post('/matches', data),
};

// Predictions
export const predictionsAPI = {
  getMy: () => api.get('/predictions'),
  submit: (data) => api.post('/predictions', data),
  getForMatch: (matchId, params) => api.get(`/predictions/match/${matchId}`, { params }),
};

// Rooms
export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  create: (data) => api.post('/rooms', data),
  getOne: (id) => api.get(`/rooms/${id}`),
  join: (code) => api.post(`/rooms/join/${code}`),
  leave: (id) => api.delete(`/rooms/${id}/leave`),
  validateInvite: (code) => api.get(`/rooms/invite/${code}`),
};

// Leaderboard
export const leaderboardAPI = {
  global: (params) => api.get('/leaderboard/global', { params }),
  room: (id) => api.get(`/leaderboard/room/${id}`),
  stats: () => api.get('/leaderboard/stats'),
};

// AI
export const aiAPI = {
  matchAnalysis: (id) => api.get(`/ai/match/${id}`),
  tips: () => api.get('/ai/tips'),
};

export default api;
