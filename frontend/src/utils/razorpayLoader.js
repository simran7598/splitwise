let loadingPromise = null;

/**
 * Loads Razorpay's Checkout.js script once and caches the promise.
 * This script is fetched by the end user's browser at runtime, not during
 * our build - Razorpay doesn't publish an npm package for Checkout itself.
 */
export const loadRazorpayScript = () => {
  if (window.Razorpay) return Promise.resolve(true);
  if (loadingPromise) return loadingPromise;

  loadingPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return loadingPromise;
};
