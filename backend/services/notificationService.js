const notificationRepository = require('../repositories/notificationRepository');
const userRepository = require('../repositories/userRepository');
const { sendPushNotification } = require('../utils/pushNotification');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

class NotificationService {
  /**
   * Core dispatch method used by every other module (groups, expenses,
   * payments, recurring bills) to notify one user. Always creates the
   * in-app notification record; additionally fires a push notification if
   * the user has push enabled and has registered device tokens. Both are
   * best-effort - a push failure never blocks or rolls back the in-app one.
   */
  async notifyUser(userId, { type, title, message, relatedGroup, relatedExpense, relatedUser }) {
    const notification = await notificationRepository.create({
      user: userId,
      type,
      title,
      message,
      relatedGroup,
      relatedExpense,
      relatedUser,
    });

    try {
      const user = await userRepository.findById(userId);
      if (user?.notificationPreferences?.push && user.deviceTokens?.length > 0) {
        const { invalidTokens } = await sendPushNotification(user.deviceTokens, { title, body: message }, {
          type,
          notificationId: notification._id.toString(),
        });
        if (invalidTokens.length > 0) {
          await userRepository.updateById(userId, {
            deviceTokens: user.deviceTokens.filter((t) => !invalidTokens.includes(t)),
          });
        }
      }
    } catch (err) {
      logger.error(`Push dispatch failed for notification ${notification._id}: ${err.message}`);
    }

    return notification;
  }

  /**
   * Same as notifyUser but for multiple recipients at once (e.g. all
   * participants of an expense). Uses insertMany for the in-app records to
   * avoid N sequential writes, then dispatches push per-user.
   */
  async notifyUsers(userIds, payload) {
    const uniqueIds = [...new Set(userIds.map((id) => id.toString()))];
    if (uniqueIds.length === 0) return [];

    const records = uniqueIds.map((userId) => ({ user: userId, ...payload }));
    const notifications = await notificationRepository.createMany(records);

    Promise.all(
      uniqueIds.map(async (userId) => {
        try {
          const user = await userRepository.findById(userId);
          if (user?.notificationPreferences?.push && user.deviceTokens?.length > 0) {
            const { invalidTokens } = await sendPushNotification(
              user.deviceTokens,
              { title: payload.title, body: payload.message },
              { type: payload.type }
            );
            if (invalidTokens.length > 0) {
              await userRepository.updateById(userId, {
                deviceTokens: user.deviceTokens.filter((t) => !invalidTokens.includes(t)),
              });
            }
          }
        } catch (err) {
          logger.error(`Push dispatch failed for user ${userId}: ${err.message}`);
        }
      })
    ).catch((err) => logger.error(`Batch push dispatch error: ${err.message}`));

    return notifications;
  }

  async listForUser(userId, options) {
    return notificationRepository.findForUser(userId, options);
  }

  async markAsRead(userId, notificationId) {
    const notification = await notificationRepository.markAsRead(notificationId, userId);
    if (!notification) throw ApiError.notFound('Notification not found');
    return notification;
  }

  async markAllAsRead(userId) {
    const result = await notificationRepository.markAllAsRead(userId);
    return { markedRead: result.modifiedCount };
  }

  async deleteNotification(userId, notificationId) {
    const notification = await notificationRepository.deleteById(notificationId, userId);
    if (!notification) throw ApiError.notFound('Notification not found');
    return { message: 'Notification deleted' };
  }

  /**
   * Registers (or re-registers) a device token for push notifications.
   * Idempotent - adding the same token twice is a no-op.
   */
  async registerDeviceToken(userId, token) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound('User not found');

    if (!user.deviceTokens.includes(token)) {
      await userRepository.updateById(userId, { $addToSet: { deviceTokens: token } });
    }
    return { message: 'Device registered for push notifications' };
  }

  async unregisterDeviceToken(userId, token) {
    await userRepository.updateById(userId, { $pull: { deviceTokens: token } });
    return { message: 'Device unregistered' };
  }

  async updatePreferences(userId, { email, push }) {
    const update = {};
    if (email !== undefined) update['notificationPreferences.email'] = email;
    if (push !== undefined) update['notificationPreferences.push'] = push;

    const user = await userRepository.updateById(userId, update);
    if (!user) throw ApiError.notFound('User not found');
    return user.notificationPreferences;
  }
}

module.exports = new NotificationService();
