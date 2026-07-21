const notificationService = require('../services/notificationService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const listNotifications = catchAsync(async (req, res) => {
  const { page, limit, unreadOnly } = req.query;
  const result = await notificationService.listForUser(req.user.id, {
    page,
    limit,
    unreadOnly: unreadOnly === 'true',
  });
  return new ApiResponse(200, result, 'Notifications fetched successfully').send(res);
});

const markAsRead = catchAsync(async (req, res) => {
  const notification = await notificationService.markAsRead(req.user.id, req.params.notificationId);
  return new ApiResponse(200, { notification }, 'Notification marked as read').send(res);
});

const markAllAsRead = catchAsync(async (req, res) => {
  const result = await notificationService.markAllAsRead(req.user.id);
  return new ApiResponse(200, result, 'All notifications marked as read').send(res);
});

const deleteNotification = catchAsync(async (req, res) => {
  const result = await notificationService.deleteNotification(req.user.id, req.params.notificationId);
  return new ApiResponse(200, null, result.message).send(res);
});

const registerDevice = catchAsync(async (req, res) => {
  const result = await notificationService.registerDeviceToken(req.user.id, req.body.token);
  return new ApiResponse(200, null, result.message).send(res);
});

const unregisterDevice = catchAsync(async (req, res) => {
  const result = await notificationService.unregisterDeviceToken(req.user.id, req.body.token);
  return new ApiResponse(200, null, result.message).send(res);
});

const updatePreferences = catchAsync(async (req, res) => {
  const preferences = await notificationService.updatePreferences(req.user.id, req.body);
  return new ApiResponse(200, { preferences }, 'Notification preferences updated').send(res);
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  registerDevice,
  unregisterDevice,
  updatePreferences,
};
