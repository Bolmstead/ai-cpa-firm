export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : await response.text();
  if (!response.ok) {
    const error = new Error(payload?.error || payload || 'Request failed.');
    error.payload = payload;
    throw error;
  }
  return payload;
}

export const api = {
  googleAuthUrl: `${API_BASE}/api/auth/google`,
  me: () => request('/api/me'),
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  getQuestionnaire: () => request('/api/questionnaire/current'),
  getSubmission: () => request('/api/questionnaire/submission'),
  saveSubmission: (answers) => request('/api/questionnaire/submission', { method: 'PATCH', body: JSON.stringify({ answers }) }),
  submitQuestionnaire: (answers) =>
    request('/api/questionnaire/submission/submit', { method: 'POST', body: JSON.stringify({ answers }) }),
  listDocuments: () => request('/api/documents'),
  presignDocument: (body) => request('/api/documents/presign', { method: 'POST', body: JSON.stringify(body) }),
  completeDocument: (id) => request(`/api/documents/${id}/complete`, { method: 'POST' }),
  adminOverview: () => request('/api/admin/overview'),
  adminUsers: () => request('/api/admin/users'),
  adminUpdateRole: (id, role) => request(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  adminSubmissions: () => request('/api/admin/submissions'),
  adminSubmission: (id) => request(`/api/admin/submissions/${id}`),
  adminUpdateSubmissionStatus: (id, body) =>
    request(`/api/admin/submissions/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  adminUpdateTaxReturn: (id, body) => request(`/api/admin/tax-returns/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
};
