import api from './api.js';

export const groupService = {
  create: (payload) => api.post('/groups', payload).then((res) => res.data),
  acceptInvitation: (token) => api.post(`/groups/invitations/${token}/accept`).then((res) => res.data),
  getMyGroup: () => api.get('/groups/me').then((res) => res.data),
  getMembers: () => api.get('/groups/me/members').then((res) => res.data),
  getInvitations: () => api.get('/groups/me/invitations').then((res) => res.data),
  createInvitation: (payload) => api.post('/groups/me/invitations', payload).then((res) => res.data),
  revokeInvitation: (id) => api.delete(`/groups/me/invitations/${id}`).then((res) => res.data),
  leave: () => api.post('/groups/leave').then((res) => res.data),
  removeMember: (userId) => api.delete(`/groups/me/members/${userId}`).then((res) => res.data),
};

export default groupService;