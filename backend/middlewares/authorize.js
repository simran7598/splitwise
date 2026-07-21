const ApiError = require('../utils/ApiError');

/**
 * Restricts access to users with one of the allowed roles.
 * Usage: router.delete('/groups/:id', authenticate, authorize('group_admin', 'platform_admin'), ...)
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action'));
    }

    next();
  };
};

module.exports = authorize;
