const { AppError } = require('./errorHandler');

/**
 * Role-based access control middleware.
 * Must run after `protect`.
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          `Forbidden: role '${req.user.role}' is not authorized to perform this action`,
          403
        )
      );
    }

    next();
  };
};

module.exports = { authorize };
