const adminService = require('../services/adminService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const listUsers = catchAsync(async (req, res) => {
  const result = await adminService.listUsers(req.query);
  return new ApiResponse(200, result, 'Users fetched successfully').send(res);
});

const getUserDetail = catchAsync(async (req, res) => {
  const user = await adminService.getUserDetail(req.params.userId);
  return new ApiResponse(200, { user }, 'User detail fetched successfully').send(res);
});

const blockUser = catchAsync(async (req, res) => {
  const user = await adminService.blockUser(req.user.id, req.params.userId, req.body.reason);
  return new ApiResponse(200, { user }, 'User blocked successfully').send(res);
});

const unblockUser = catchAsync(async (req, res) => {
  const user = await adminService.unblockUser(req.user.id, req.params.userId);
  return new ApiResponse(200, { user }, 'User unblocked successfully').send(res);
});

const changeUserRole = catchAsync(async (req, res) => {
  const user = await adminService.changeUserRole(req.user.id, req.params.userId, req.body.role);
  return new ApiResponse(200, { user }, 'User role updated successfully').send(res);
});

const deleteUser = catchAsync(async (req, res) => {
  const result = await adminService.deleteUser(req.user.id, req.params.userId);
  return new ApiResponse(200, null, result.message).send(res);
});

const listGroups = catchAsync(async (req, res) => {
  const result = await adminService.listGroups(req.query);
  return new ApiResponse(200, result, 'Groups fetched successfully').send(res);
});

const getGroupDetail = catchAsync(async (req, res) => {
  const group = await adminService.getGroupDetail(req.params.groupId);
  return new ApiResponse(200, { group }, 'Group detail fetched successfully').send(res);
});

const suspendGroup = catchAsync(async (req, res) => {
  const group = await adminService.suspendGroup(req.user.id, req.params.groupId, req.body.reason);
  return new ApiResponse(200, { group }, 'Group suspended successfully').send(res);
});

const unsuspendGroup = catchAsync(async (req, res) => {
  const group = await adminService.unsuspendGroup(req.user.id, req.params.groupId);
  return new ApiResponse(200, { group }, 'Group unsuspended successfully').send(res);
});

const deleteGroup = catchAsync(async (req, res) => {
  const result = await adminService.deleteGroup(req.user.id, req.params.groupId);
  return new ApiResponse(200, null, result.message).send(res);
});

const getPlatformAnalytics = catchAsync(async (req, res) => {
  const analytics = await adminService.getPlatformAnalytics();
  return new ApiResponse(200, analytics, 'Platform analytics fetched successfully').send(res);
});

const listPayments = catchAsync(async (req, res) => {
  const result = await adminService.listPayments(req.query);
  return new ApiResponse(200, result, 'Payments fetched successfully').send(res);
});

const submitReport = catchAsync(async (req, res) => {
  const report = await adminService.submitReport(req.user.id, req.body);
  return new ApiResponse(201, { report }, 'Report submitted successfully').send(res);
});

const listReports = catchAsync(async (req, res) => {
  const result = await adminService.listReports(req.query);
  return new ApiResponse(200, result, 'Reports fetched successfully').send(res);
});

const resolveReport = catchAsync(async (req, res) => {
  const report = await adminService.resolveReport(req.user.id, req.params.reportId, req.body.resolutionNote);
  return new ApiResponse(200, { report }, 'Report resolved successfully').send(res);
});

const dismissReport = catchAsync(async (req, res) => {
  const report = await adminService.dismissReport(req.user.id, req.params.reportId, req.body.resolutionNote);
  return new ApiResponse(200, { report }, 'Report dismissed successfully').send(res);
});

const listActivityLog = catchAsync(async (req, res) => {
  const result = await adminService.listActivityLog(req.query);
  return new ApiResponse(200, result, 'Activity log fetched successfully').send(res);
});

const getSettings = catchAsync(async (req, res) => {
  const settings = await adminService.getSettings();
  return new ApiResponse(200, { settings }, 'Settings fetched successfully').send(res);
});

const updateSetting = catchAsync(async (req, res) => {
  const setting = await adminService.updateSetting(req.user.id, req.params.key, req.body.value);
  return new ApiResponse(200, { setting }, 'Setting updated successfully').send(res);
});

module.exports = {
  listUsers,
  getUserDetail,
  blockUser,
  unblockUser,
  changeUserRole,
  deleteUser,
  listGroups,
  getGroupDetail,
  suspendGroup,
  unsuspendGroup,
  deleteGroup,
  getPlatformAnalytics,
  listPayments,
  submitReport,
  listReports,
  resolveReport,
  dismissReport,
  listActivityLog,
  getSettings,
  updateSetting,
};
