const jwt = require('jsonwebtoken');
const User = require('../../database/models/User');
const { AppError } = require('./errorHandler');

/**
 * Verifies the JWT from HttpOnly cookie (`req.cookies.token`) or Bearer header,
 * and ensures the user exists and isActive in MongoDB.
 */
const protect = async (req, res, next) => {
  try {
    let token = req.cookies && req.cookies.token ? req.cookies.token : null;

    if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('Authentication required: missing token', 401));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new AppError('Authentication failed: user no longer exists', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Account is deactivated. Contact an administrator.', 401));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { protect };
