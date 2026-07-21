const admin = require('firebase-admin');
const logger = require('../utils/logger');

let firebaseApp = null;
let initAttempted = false;

/**
 * Lazily initializes the Firebase Admin app from a service account JSON
 * provided via FIREBASE_SERVICE_ACCOUNT (as a JSON string, e.g. from an
 * environment variable or secrets manager). Returns null if not configured
 * rather than throwing, so push notifications become a no-op instead of
 * crashing the app when Firebase credentials aren't set up yet.
 */
const getFirebaseApp = () => {
  if (initAttempted) return firebaseApp;
  initAttempted = true;

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!serviceAccountJson) {
    logger.warn('FIREBASE_SERVICE_ACCOUNT not configured - push notifications are disabled');
    return null;
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountJson);
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    logger.info('Firebase Admin initialized - push notifications enabled');
    return firebaseApp;
  } catch (err) {
    logger.error(`Failed to initialize Firebase Admin: ${err.message}`);
    return null;
  }
};

module.exports = { getFirebaseApp, admin };
