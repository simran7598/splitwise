/**
 * Wraps an async controller/middleware function and forwards any
 * rejected promise to Express's error handling middleware via next().
 * @param {Function} requestHandler
 */
const catchAsync = (requestHandler) => (req, res, next) => {
  Promise.resolve(requestHandler(req, res, next)).catch(next);
};

module.exports = catchAsync;
