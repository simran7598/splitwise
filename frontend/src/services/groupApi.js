import api from './apiClient';

export const groupApi = {
  createGroup: (payload) => api.post('/groups', payload),
  listMyGroups: (includeArchived = false) => api.get('/groups', { params: { includeArchived } }),
  getGroup: (groupId) => api.get(`/groups/${groupId}`),
  updateGroup: (groupId, payload) => api.patch(`/groups/${groupId}`, payload),
  deleteGroup: (groupId) => api.delete(`/groups/${groupId}`),
  leaveGroup: (groupId) => api.post(`/groups/${groupId}/leave`),
  removeMember: (groupId, userId) => api.delete(`/groups/${groupId}/members/${userId}`),
  promoteMember: (groupId, userId, role) => api.patch(`/groups/${groupId}/members/${userId}/role`, { role }),
  transferOwnership: (groupId, userId) => api.post(`/groups/${groupId}/transfer-ownership/${userId}`),
  inviteMember: (groupId, email) => api.post(`/groups/${groupId}/invite`, { email }),
  listPendingInvites: () => api.get('/groups/invites/pending'),
  acceptInvite: (invitationId) => api.post(`/groups/invites/${invitationId}/accept`),
  rejectInvite: (invitationId) => api.post(`/groups/invites/${invitationId}/reject`),
  getGroupPreview: (inviteCode) => api.get(`/groups/join/${inviteCode}/preview`),
  joinViaLink: (inviteCode) => api.post(`/groups/join/${inviteCode}`),
  regenerateInviteLink: (groupId) => api.post(`/groups/${groupId}/invite-link/regenerate`),
  listJoinRequests: (groupId) => api.get(`/groups/${groupId}/join-requests`),
  approveJoinRequest: (groupId, requestId) => api.post(`/groups/${groupId}/join-requests/${requestId}/approve`),
  rejectJoinRequest: (groupId, requestId) => api.post(`/groups/${groupId}/join-requests/${requestId}/reject`),
};
