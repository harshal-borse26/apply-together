import api from './api.js';

// Blank filters mean "no filter" and are omitted from the query string.
const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null));

export const opportunityService = {
  create: (groupId, payload) => api.post(`/groups/${groupId}/opportunities`, payload).then((res) => res.data),
  getAll: (groupId, params) => api.get(`/groups/${groupId}/opportunities`, { params: cleanParams(params) }).then((res) => res.data),
  getById: (groupId, id) => api.get(`/groups/${groupId}/opportunities/${id}`).then((res) => res.data),
  update: (groupId, id, payload) => api.patch(`/groups/${groupId}/opportunities/${id}`, payload).then((res) => res.data),
  delete: (groupId, id) => api.delete(`/groups/${groupId}/opportunities/${id}`).then((res) => res.data),
};

export default opportunityService;