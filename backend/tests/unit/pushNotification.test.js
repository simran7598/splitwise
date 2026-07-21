describe('pushNotification - graceful degradation without Firebase configured', () => {
  const originalEnv = process.env.FIREBASE_SERVICE_ACCOUNT;

  beforeEach(() => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    jest.resetModules();
  });

  afterAll(() => {
    if (originalEnv) process.env.FIREBASE_SERVICE_ACCOUNT = originalEnv;
  });

  it('returns a no-op result instead of throwing when Firebase is not configured', async () => {
    const { sendPushNotification } = require('../../utils/pushNotification');
    const result = await sendPushNotification(['token1', 'token2'], { title: 'Test', body: 'Body' });
    expect(result).toEqual({ sent: 0, invalidTokens: [] });
  });

  it('handles an empty token list without error', async () => {
    const { sendPushNotification } = require('../../utils/pushNotification');
    const result = await sendPushNotification([], { title: 'Test', body: 'Body' });
    expect(result).toEqual({ sent: 0, invalidTokens: [] });
  });

  it('handles a null/undefined token list without error', async () => {
    const { sendPushNotification } = require('../../utils/pushNotification');
    const result = await sendPushNotification(undefined, { title: 'Test', body: 'Body' });
    expect(result).toEqual({ sent: 0, invalidTokens: [] });
  });

  it('getFirebaseApp returns null when not configured, and caches that result', () => {
    const { getFirebaseApp } = require('../../config/firebase');
    expect(getFirebaseApp()).toBeNull();
    expect(getFirebaseApp()).toBeNull();
  });
});
