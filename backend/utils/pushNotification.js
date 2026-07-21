const { getFirebaseApp, admin } = require('../config/firebase');
const logger = require('./logger');

/**
 * Sends a push notification to one or more FCM device tokens. Silently
 * no-ops (with a debug log) if Firebase isn't configured, and prunes any
 * tokens FCM reports as invalid/unregistered so they don't keep failing
 * on every future send.
 * @param {string[]} tokens
 * @param {{title: string, body: string}} notification
 * @param {Object} [data] - optional key-value payload for deep-linking
 * @returns {Promise<{sent: number, invalidTokens: string[]}>}
 */
const sendPushNotification = async (tokens, notification, data = {}) => {
  const app = getFirebaseApp();
  if (!app) {
    logger.debug(`Push notification skipped (Firebase not configured): "${notification.title}"`);
    return { sent: 0, invalidTokens: [] };
  }

  const validTokens = (tokens || []).filter(Boolean);
  if (validTokens.length === 0) return { sent: 0, invalidTokens: [] };

  try {
    const response = await admin.messaging().sendEachForMulticast({
      tokens: validTokens,
      notification,
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
    });

    const invalidTokens = [];
    response.responses.forEach((res, i) => {
      if (!res.success) {
        const code = res.error?.code;
        if (code === 'messaging/invalid-registration-token' || code === 'messaging/registration-token-not-registered') {
          invalidTokens.push(validTokens[i]);
        } else {
          logger.warn(`Push notification failed for a token: ${res.error?.message}`);
        }
      }
    });

    return { sent: response.successCount, invalidTokens };
  } catch (err) {
    logger.error(`Push notification batch failed: ${err.message}`);
    return { sent: 0, invalidTokens: [] };
  }
};

module.exports = { sendPushNotification };
