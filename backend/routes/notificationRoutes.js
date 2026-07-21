const express = require('express');
const notificationController = require('../controllers/notificationController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const {
  notificationIdParamValidator,
  listNotificationsValidator,
  registerDeviceValidator,
  preferencesValidator,
} = require('../validators/notificationValidator');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Notifications
 *   description: In-app notification feed and push notification device registration
 */

router.use(authenticate);

router.get('/', listNotificationsValidator, validate, notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:notificationId/read', notificationIdParamValidator, validate, notificationController.markAsRead);
router.delete('/:notificationId', notificationIdParamValidator, validate, notificationController.deleteNotification);

router.post('/devices', registerDeviceValidator, validate, notificationController.registerDevice);
router.delete('/devices', registerDeviceValidator, validate, notificationController.unregisterDevice);

router.patch('/preferences', preferencesValidator, validate, notificationController.updatePreferences);

module.exports = router;
