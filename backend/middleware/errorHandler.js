const multer = require('multer');

class AppError extends Error {
  constructor(message, statusCode = 500, data = null) {
    super(message);
    this.statusCode = statusCode;
    this.data = data;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Central Express error-handling middleware.
 * Normalizes Mongoose, JWT, Multer, and custom AppError instances into { success, message, data }.
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let data = err.data ?? null;

  // Mongoose ValidationError -> 400
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const details = Object.values(err.errors).map((e) => e.message);
    message = details[0] || 'Validation failed';
    data = { errors: details };
  }

  // Mongoose Duplicate Key (11000) -> 409
  if (err.code === 11000) {
    statusCode = 409;
    const keys = Object.keys(err.keyPattern || err.keyValue || {});
    if (keys.includes('session') && keys.includes('reviewer')) {
      message = 'You have already submitted a review for this session';
    } else if (keys.length > 0) {
      const field = keys[0];
      message = `Duplicate value for '${field}'. A record with this ${field} already exists`;
    } else {
      message = 'Duplicate resource conflict';
    }
    data = null;
  }

  // Mongoose CastError (invalid ObjectId, etc.) -> 400
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'identifier'}: ${err.value}`;
    data = null;
  }

  // JWT errors -> 401
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
    data = null;
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
    data = null;
  }

  // Multer upload errors -> 400
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Uploaded file exceeds the 5 MB size limit';
    } else {
      message = err.message || 'File upload error';
    }
    data = null;
  }

  const responsePayload = {
    success: false,
    message,
    data,
  };

  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
    responsePayload.stack = err.stack;
  }

  res.status(statusCode).json(responsePayload);
};

module.exports = {
  AppError,
  errorHandler,
};
