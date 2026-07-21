const groupService = require('../services/groupService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const createGroup = catchAsync(async (req, res) => {
  const group = await groupService.createGroup(req.user.id, req.body);
  return new ApiResponse(201, { group }, 'Group created successfully').send(res);
});

const listMyGroups = catchAsync(async (req, res) => {
  const includeArchived = req.query.includeArchived === 'true';
  const groups = await groupService.listMyGroups(req.user.id, { includeArchived });
  return new ApiResponse(200, { groups }, 'Groups fetched successfully').send(res);
});

const getGroup = catchAsync(async (req, res) => {
  const group = await groupService.getGroupById(req.user.id, req.params.groupId);
  return new ApiResponse(200, { group }, 'Group fetched successfully').send(res);
});

const updateGroup = catchAsync(async (req, res) => {
  const group = await groupService.updateGroup(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(200, { group }, 'Group updated successfully').send(res);
});

const deleteGroup = catchAsync(async (req, res) => {
  const result = await groupService.deleteGroup(req.user.id, req.params.groupId);
  return new ApiResponse(200, null, result.message).send(res);
});

const leaveGroup = catchAsync(async (req, res) => {
  const result = await groupService.leaveGroup(req.user.id, req.params.groupId);
  return new ApiResponse(200, null, result.message).send(res);
});

const removeMember = catchAsync(async (req, res) => {
  const group = await groupService.removeMember(req.user.id, req.params.groupId, req.params.userId);
  return new ApiResponse(200, { group }, 'Member removed successfully').send(res);
});

const promoteMember = catchAsync(async (req, res) => {
  const group = await groupService.promoteMember(req.user.id, req.params.groupId, req.params.userId, req.body.role);
  return new ApiResponse(200, { group }, 'Member role updated successfully').send(res);
});

const transferOwnership = catchAsync(async (req, res) => {
  const group = await groupService.transferOwnership(req.user.id, req.params.groupId, req.params.userId);
  return new ApiResponse(200, { group }, 'Ownership transferred successfully').send(res);
});

const inviteMember = catchAsync(async (req, res) => {
  const invitation = await groupService.inviteMemberByEmail(req.user.id, req.params.groupId, req.body.email);
  return new ApiResponse(201, { invitation }, 'Invitation sent successfully').send(res);
});

const listMyPendingInvites = catchAsync(async (req, res) => {
  const invitations = await groupService.listMyPendingInvites(req.user.email);
  return new ApiResponse(200, { invitations }, 'Pending invitations fetched successfully').send(res);
});

const acceptInvite = catchAsync(async (req, res) => {
  const group = await groupService.acceptInvite(req.user.id, req.user.email, req.params.invitationId);
  return new ApiResponse(200, { group }, 'Invitation accepted successfully').send(res);
});

const rejectInvite = catchAsync(async (req, res) => {
  const result = await groupService.rejectInvite(req.user.email, req.params.invitationId);
  return new ApiResponse(200, null, result.message).send(res);
});

const getGroupPreview = catchAsync(async (req, res) => {
  const preview = await groupService.getGroupPreviewByInviteCode(req.params.inviteCode);
  return new ApiResponse(200, { group: preview }, 'Group preview fetched successfully').send(res);
});

const joinViaLink = catchAsync(async (req, res) => {
  const result = await groupService.joinViaLink(req.user.id, req.params.inviteCode);
  const message = result.requiresApproval ? result.message : 'Joined group successfully';
  return new ApiResponse(200, result.requiresApproval ? null : { group: result.group }, message).send(res);
});

const regenerateInviteLink = catchAsync(async (req, res) => {
  const result = await groupService.regenerateInviteLink(req.user.id, req.params.groupId);
  return new ApiResponse(200, result, 'Invite link regenerated successfully').send(res);
});

const listJoinRequests = catchAsync(async (req, res) => {
  const requests = await groupService.listJoinRequests(req.user.id, req.params.groupId);
  return new ApiResponse(200, { requests }, 'Join requests fetched successfully').send(res);
});

const approveJoinRequest = catchAsync(async (req, res) => {
  const group = await groupService.resolveJoinRequest(req.user.id, req.params.groupId, req.params.requestId, true);
  return new ApiResponse(200, { group }, 'Join request approved').send(res);
});

const rejectJoinRequest = catchAsync(async (req, res) => {
  const group = await groupService.resolveJoinRequest(req.user.id, req.params.groupId, req.params.requestId, false);
  return new ApiResponse(200, { group }, 'Join request rejected').send(res);
});

module.exports = {
  createGroup,
  listMyGroups,
  getGroup,
  updateGroup,
  deleteGroup,
  leaveGroup,
  removeMember,
  promoteMember,
  transferOwnership,
  inviteMember,
  listMyPendingInvites,
  acceptInvite,
  rejectInvite,
  getGroupPreview,
  joinViaLink,
  regenerateInviteLink,
  listJoinRequests,
  approveJoinRequest,
  rejectJoinRequest,
};
