const { param, query, body } = require('express-validator');

const notificationIdParamValidator = [param('notificationId').isMongoId().withMessage('Invalid notification id')];

const listNotificationsValidator = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('unreadOnly').optional().isBoolean(),
];

const registerDeviceValidator = [body('token').trim().notEmpty().withMessage('Device token is required')];

const preferencesValidator = [
  body('email').optional().isBoolean().withMessage('email must be true or false'),
  body('push').optional().isBoolean().withMessage('push must be true or false'),
];

module.exports = {
  notificationIdParamValidator,
  listNotificationsValidator,
  registerDeviceValidator,
  preferencesValidator,
};
