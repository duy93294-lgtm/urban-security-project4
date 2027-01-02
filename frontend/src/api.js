export const API_BASE = import.meta.env.VITE_API_BASE || '';
const TOKEN_KEY = 'urban_sec_token';

export const authStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const token = authStorage.get();
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const payload = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith('/api/auth/login')) {
    authStorage.clear();
  }
  if (!res.ok || (payload && payload.success === false)) {
    const msg = payload?.message || `Lỗi kết nối API (HTTP ${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return payload?.data ?? payload;
}

function qs(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  });
  const str = search.toString();
  return str ? `?${str}` : '';
}

export const api = {
  // Auth
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/api/auth/me'),

  // Incidents
  getIncidents: (filters) => request(`/api/incidents${qs(filters)}`),
  getIncident: (id) => request(`/api/incidents/${id}`),
  createIncident: (body) => request('/api/incidents', { method: 'POST', body: JSON.stringify(body) }),
  updateIncident: (id, body) => request(`/api/incidents/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  verifyIncident: (id, body) => request(`/api/incidents/${id}/verify`, { method: 'PATCH', body: JSON.stringify(body) }),
  requestIncidentInfo: (id, body) => request(`/api/incidents/${id}/request-info`, { method: 'PATCH', body: JSON.stringify(body) }),
  rejectIncident: (id, body) => request(`/api/incidents/${id}/reject`, { method: 'PATCH', body: JSON.stringify(body) }),
  resolveIncident: (id, body) => request(`/api/incidents/${id}/resolve`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteIncident: (id) => request(`/api/incidents/${id}`, { method: 'DELETE' }),
  getIncidentLogs: (id) => request(`/api/incidents/${id}/logs`),

  // Dispatches
  getDispatches: (filters) => request(`/api/dispatches${qs(filters)}`),
  dispatchBatch: (body) => request('/api/dispatches', { method: 'POST', body: JSON.stringify(body) }),
  updateDispatch: (id, body) => request(`/api/dispatches/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateDispatchStatus: (id, body) => request(`/api/dispatches/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteDispatch: (id) => request(`/api/dispatches/${id}`, { method: 'DELETE' }),

  // Media
  getMedia: (incidentId, stage) => request(`/api/media${qs({ incidentId, stage })}`),
  uploadMedia: ({ incidentId, dispatchId, uploadedById, stage, caption, file }) => {
    const form = new FormData();
    form.append('incidentId', String(incidentId));
    if (dispatchId) form.append('dispatchId', String(dispatchId));
    form.append('uploadedById', String(uploadedById));
    form.append('stage', stage);
    if (caption) form.append('caption', caption);
    form.append('file', file);
    return request('/api/media/upload', { method: 'POST', body: form });
  },
  deleteMedia: (id) => request(`/api/media/${id}`, { method: 'DELETE' }),

  // Reviews
  getReviews: (incidentId) => request(`/api/reviews${qs({ incidentId })}`),
  getUnitRatingStats: () => request('/api/reviews/stats/units'),
  createReview: (body) => request('/api/reviews', { method: 'POST', body: JSON.stringify(body) }),
  deleteReview: (id) => request(`/api/reviews/${id}`, { method: 'DELETE' }),

  // Notifications (strictly scoped to authenticated JWT user on Backend)
  getNotifications: (filters) => {
    const query = typeof filters === 'object' && filters !== null ? { ...filters } : {};
    delete query.userId;
    return request(`/api/notifications${qs(query)}`);
  },
  getNotification: (id) => request(`/api/notifications/${id}`),
  sendNotification: (body) => request('/api/notifications/send', { method: 'POST', body: JSON.stringify(body) }),
  markNotificationRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  updateNotificationActionStatus: (id, actionStatus) =>
    request(`/api/notifications/${id}/action-status`, { method: 'PATCH', body: JSON.stringify({ actionStatus }) }),
  markAllNotificationsRead: () => request('/api/notifications/read-all', { method: 'PATCH' }),
  deleteNotification: (id) => request(`/api/notifications/${id}`, { method: 'DELETE' }),

  // Units
  getUnits: (agencyType) => request(`/api/units${qs({ agencyType })}`),
  createUnit: (body) => request('/api/units', { method: 'POST', body: JSON.stringify(body) }),
  updateUnit: (id, body) => request(`/api/units/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteUnit: (id) => request(`/api/units/${id}`, { method: 'DELETE' }),

  // Users
  getUsers: (filters) => request(`/api/users${qs(filters)}`),
  createUser: (body) => request('/api/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id, body) => request(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateMyDuty: (body) => request('/api/users/me/duty', { method: 'PATCH', body: JSON.stringify(body) }),
  updateMyProfile: (body) => request('/api/users/me/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  changeMyPassword: (body) => request('/api/users/me/password', { method: 'PATCH', body: JSON.stringify(body) }),
  deleteUser: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),

  // Incident Types
  getIncidentTypes: () => request('/api/incident-types'),
  createIncidentType: (body) => request('/api/incident-types', { method: 'POST', body: JSON.stringify(body) }),
  updateIncidentType: (id, body) => request(`/api/incident-types/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteIncidentType: (id) => request(`/api/incident-types/${id}`, { method: 'DELETE' }),

  // Roles & Permissions
  getRoles: () => request('/api/roles'),
  getPermissionsCatalog: () => request('/api/roles/permissions'),
  createRole: (body) => request('/api/roles', { method: 'POST', body: JSON.stringify(body) }),
  updateRole: (id, body) => request(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateRolePermissions: (id, permissions) =>
    request(`/api/roles/${id}/permissions`, { method: 'PUT', body: JSON.stringify({ permissions }) }),
  deleteRole: (id) => request(`/api/roles/${id}`, { method: 'DELETE' }),

  // Feedbacks
  getFeedbacks: (filters) => request(`/api/feedbacks${qs(filters)}`),
  createFeedback: (body) => request('/api/feedbacks', { method: 'POST', body: JSON.stringify(body) }),
  replyFeedback: (id, body) => request(`/api/feedbacks/${id}/reply`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteFeedback: (id) => request(`/api/feedbacks/${id}`, { method: 'DELETE' }),

  // System Broadcast Announcements
  getActiveAnnouncement: () => request('/api/announcements/active'),
  getAnnouncements: () => request('/api/announcements'),
  createAnnouncement: (body) => request('/api/announcements', { method: 'POST', body: JSON.stringify(body) }),
  toggleAnnouncement: (id, active) => request(`/api/announcements/${id}/toggle${qs({ active })}`, { method: 'PATCH' }),
  deleteAnnouncement: (id) => request(`/api/announcements/${id}`, { method: 'DELETE' }),

  // Support Chat
  getSupportConversations: (status) => request(`/api/support-chat/conversations${qs({ status })}`),
  openSupportConversation: (body) => request('/api/support-chat/conversations', { method: 'POST', body: JSON.stringify(body || {}) }),
  getSupportMessages: (id) => request(`/api/support-chat/conversations/${id}/messages`),
  sendSupportMessage: (id, content) => request(`/api/support-chat/conversations/${id}/messages`, { method: 'POST', body: JSON.stringify({ content }) }),
  updateSupportConversationStatus: (id, status) => request(`/api/support-chat/conversations/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

export function mediaUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}
