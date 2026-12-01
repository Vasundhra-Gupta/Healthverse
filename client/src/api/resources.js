import { api } from './client.js'

export const authApi = {
  login: (email, password) => api.post('/api/auth/login', { email, password }),
  register: (name, email, password) =>
    api.post('/api/auth/register', { name, email, password }),
  profile: () => api.get('/api/auth/profile'),
  updateProfile: (patch) => api.put('/api/auth/profile', patch),
}

export const coachApi = {
  dashboard: () => api.get('/api/coach/dashboard'),
}

export const mealsApi = {
  list: ({ date, limit = 20, offset = 0 } = {}) => {
    const q = new URLSearchParams()
    if (date) q.set('date', date)
    q.set('limit', String(limit))
    q.set('offset', String(offset))
    return api.get(`/api/meals?${q.toString()}`)
  },
  today: () => api.get('/api/meals/today'),
  get: (id) => api.get(`/api/meals/${id}`),
  del: (id) => api.del(`/api/meals/${id}`),
  uploadPhoto: (formData) =>
    api.postForm('/api/meals/photo', formData, { timeout: 120_000 }),
  analyseText: (description, meal_type) =>
    api.post(
      '/api/meals/text',
      { description, ...(meal_type ? { meal_type } : {}) },
      { timeout: 120_000 },
    ),
  logFoods: (items, meal_type, note) =>
    api.post('/api/meals/foods', {
      items,
      ...(meal_type ? { meal_type } : {}),
      ...(note ? { note } : {}),
    }),
}

export const foodsApi = {
  search: (q = '', category) => {
    const p = new URLSearchParams({ q, limit: '40' })
    if (category) p.set('category', category)
    return api.get(`/api/foods/search?${p.toString()}`)
  },
  categories: () => api.get('/api/foods/categories'),
  parse: (text) =>
    api.get(`/api/foods/parse?text=${encodeURIComponent(text)}`),
}

export const checkinsApi = {
  today: () => api.get('/api/checkins/today'),
  answer: (id, answer) => api.post(`/api/checkins/${id}/answer`, { answer }),
  skip: (id) => api.post(`/api/checkins/${id}/skip`),
  log: (days = 14) => api.get(`/api/checkins/log?days=${days}`),
}

export const chatApi = {
  send: (message) => api.post('/api/chat', { message }, { timeout: 120_000 }),
  history: () => api.get('/api/chat/history'),
  clear: () => api.del('/api/chat/history'),
}

export const documentsApi = {
  list: () => api.get('/api/documents'),
  get: (id) => api.get(`/api/documents/${id}`),
  upload: (file, report_date) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('report_date', report_date)
    return api.postForm('/api/documents', fd, { timeout: 150_000 })
  },
  del: (id) => api.del(`/api/documents/${id}`),
}

export const loopApi = {
  impact: (narrate = true) => api.get(`/api/loop/impact?narrate=${narrate}`),
}

export const progressApi = {
  summary: () => api.get('/api/progress/summary'),
  history: (weeks = 8) => api.get(`/api/progress/history?weeks=${weeks}`),
  calendar: (days = 60) => api.get(`/api/progress/calendar?days=${days}`),
}

export const insightsApi = {
  plan: () => api.get('/api/insights/plan', { timeout: 120_000 }),
}

export const notificationsApi = {
  inbox: () => api.get('/api/notifications/inbox'),
  settings: () => api.get('/api/notifications/settings'),
  saveSettings: (body) => api.put('/api/notifications/settings', body),
  publicKey: () => api.get('/api/notifications/public-key'),
  subscribe: (sub) => api.post('/api/notifications/subscribe', sub),
  unsubscribe: (endpoint) =>
    api.post('/api/notifications/unsubscribe', { endpoint }),
  test: () => api.post('/api/notifications/test'),
}

export const demoApi = {
  status: () => api.get('/api/demo/status'),
  seed: () => api.post('/api/demo/seed'),
  reset: () => api.del('/api/demo/reset'),
}
