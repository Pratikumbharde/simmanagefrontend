import { api } from '../context/AuthContext';

// ==================== Snapshot Image URL Helper ====================

/**
 * Get the URL for serving a snapshot image.
 * Images are stored on the filesystem and served via Express static (/uploads/).
 * For legacy Cloudinary snapshots, the snapshot.imageUrl (Cloudinary URL) is used directly.
 *
 * @param {Object} snapshot - The snapshot object (must have imageUrl field)
 * @returns {string} The URL to use as img src
 */
export const getSnapshotImageUrl = (snapshot) => {
  if (!snapshot) return '';
  // Legacy Cloudinary snapshots: imageUrl is a full http(s) URL
  if (snapshot.imageUrl && snapshot.imageUrl.startsWith('http')) {
    return snapshot.imageUrl;
  }
  // New filesystem-stored snapshots: imageUrl is "/uploads/<id>.<ext>"
  if (snapshot.imageUrl) {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const serverOrigin = apiUrl.replace(/\/api$/, '');
    return `${serverOrigin}${snapshot.imageUrl}`;
  }
  return '';
};

/**
 * @deprecated Use getSnapshotImageUrl(snapshot) instead.
 * Backward-compatible shim that accepts the old (snapshotId, imageUrl) arguments.
 */
export const getSnapshotImageUrlWithAuth = (snapshotIdOrSnapshot, imageUrl) => {
  // If called with new pattern: getSnapshotImageUrlWithAuth(snapshot)
  if (typeof snapshotIdOrSnapshot === 'object' && snapshotIdOrSnapshot !== null) {
    return getSnapshotImageUrl(snapshotIdOrSnapshot);
  }
  // If called with old pattern: getSnapshotImageUrlWithAuth(snapshotId, imageUrl)
  // Build a snapshot-like object for compatibility
  return getSnapshotImageUrl({ imageUrl: imageUrl || null });
};

// ==================== Office APIs ====================

export const officeApi = {
  getAll: (params = {}) => api.get('/cctv/offices', { params }),
  getById: (id) => api.get(`/cctv/offices/${id}`),
  create: (data) => api.post('/cctv/offices', data),
  update: (id, data) => api.put(`/cctv/offices/${id}`, data),
  delete: (id) => api.delete(`/cctv/offices/${id}`),
};

// ==================== Camera APIs ====================

export const cameraApi = {
  getAll: (params = {}) => api.get('/cctv/cameras', { params }),
  getById: (id) => api.get(`/cctv/cameras/${id}`),
  create: (data) => api.post('/cctv/cameras', data),
  update: (id, data) => api.put(`/cctv/cameras/${id}`, data),
  delete: (id) => api.delete(`/cctv/cameras/${id}`),
  getStats: (params = {}) => api.get('/cctv/cameras/stats', { params }),
  testConnection: (data) => api.post('/cctv/cameras/test-connection', data),
};

// ==================== Agent APIs ====================

export const agentApi = {
  getAll: (params = {}) => api.get('/cctv/agents', { params }),
  getById: (id) => api.get(`/cctv/agents/${id}`),
  getStatus: (id) => api.get(`/cctv/agents/${id}/status`),
  generateActivationCode: (data) => api.post('/cctv/agents/activation-code', data),
  revoke: (id) => api.post(`/cctv/agents/${id}/revoke`),
};

// ==================== Snapshot APIs ====================

export const snapshotApi = {
  getAll: (params = {}) => api.get('/cctv/snapshots', { params }),
  getByCamera: (cameraId, params = {}) => api.get(`/cctv/snapshots/camera/${cameraId}`, { params }),
  getLatest: (cameraId) => api.get(`/cctv/snapshots/latest/${cameraId}`),
  getById: (id) => api.get(`/cctv/snapshots/${id}`),
  delete: (id) => api.delete(`/cctv/snapshots/${id}`),
};

// ==================== Alert APIs ====================

export const alertApi = {
  getAll: (params = {}) => api.get('/cctv/alerts', { params }),
  getByCamera: (cameraId, params = {}) => api.get(`/cctv/alerts/camera/${cameraId}`, { params }),
  acknowledge: (id) => api.patch(`/cctv/alerts/${id}/acknowledge`),
  resolve: (id, data = {}) => api.patch(`/cctv/alerts/${id}/resolve`, data),
};

// ==================== Dashboard APIs ====================

export const cctvDashboardApi = {
  getStats: (params = {}) => api.get('/cctv/dashboard/stats', { params }),
  getRecentSnapshots: (params = {}) => api.get('/cctv/dashboard/recent-snapshots', { params }),
};

export default {
  office: officeApi,
  camera: cameraApi,
  agent: agentApi,
  snapshot: snapshotApi,
  alert: alertApi,
  dashboard: cctvDashboardApi,
};