import api from './api.js';

export const groupService = {
  create: (payload) => api.post('/groups', payload).then((res) => res.data),
  join: (payload) => api.post('/groups/join', payload).then((res) => res.data),
  getMyGroup: () => api.get('/groups/me').then((res) => res.data),
  getMembers: () => api.get('/groups/me/members').then((res) => res.data),
  getInvite: () => api.get('/groups/me/invite').then((res) => res.data),
  leave: () => api.post('/groups/leave').then((res) => res.data),
  removeMember: (userId) => api.delete(`/groups/me/members/${userId}`).then((res) => res.data),
};

export default groupService;
