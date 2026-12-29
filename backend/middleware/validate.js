const mongoose = require('mongoose');
const { AppError } = require('./errorHandler');

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

function validateField(fieldName, value, rule, location) {
  const errors = [];
  const isMissing = value === undefined || value === null || value === '';

  if (rule.required && isMissing) {
    errors.push(`${fieldName} is required (${location})`);
    return errors;
  }

  if (isMissing) {
    return errors;
  }

  if (rule.type === 'objectId') {
    if (!mongoose.Types.ObjectId.isValid(String(value))) {
      errors.push(`${fieldName} must be a valid ID`);
    }
    return errors;
  }

  if (rule.type === 'string') {
    if (typeof value !== 'string') {
      errors.push(`${fieldName} must be a string`);
      return errors;
    }
    const trimmed = value.trim();
    if (rule.required && !trimmed) {
      errors.push(`${fieldName} cannot be empty`);
      return errors;
    }
    if (rule.min !== undefined && trimmed.length < rule.min) {
      errors.push(`${fieldName} must be at least ${rule.min} characters`);
    }
    if (rule.max !== undefined && trimmed.length > rule.max) {
      errors.push(`${fieldName} cannot exceed ${rule.max} characters`);
    }
  }

  if (rule.type === 'number' || rule.type === 'integer') {
    const num = typeof value === 'number' ? value : Number(value);
    if (Number.isNaN(num) || typeof value === 'boolean') {
      errors.push(`${fieldName} must be a valid number`);
      return errors;
    }
    if (rule.type === 'integer' && !Number.isInteger(num)) {
      errors.push(`${fieldName} must be an integer`);
    }
    if (rule.min !== undefined && num < rule.min) {
      errors.push(`${fieldName} must be at least ${rule.min}`);
    }
    if (rule.max !== undefined && num > rule.max) {
      errors.push(`${fieldName} cannot exceed ${rule.max}`);
    }
  }

  if (rule.type === 'boolean' && typeof value !== 'boolean') {
    errors.push(`${fieldName} must be a boolean`);
  }

  if (rule.email && !EMAIL_REGEX.test(String(value))) {
    errors.push(`${fieldName} must be a valid email address`);
  }

  if (rule.enum && !rule.enum.includes(value)) {
    errors.push(`${fieldName} must be one of: ${rule.enum.join(', ')}`);
  }

  if (rule.pattern && !rule.pattern.test(String(value))) {
    errors.push(rule.patternMessage || `${fieldName} format is invalid`);
  }

  if (typeof rule.custom === 'function') {
    const customMsg = rule.custom(value);
    if (customMsg) {
      errors.push(customMsg);
    }
  }

  return errors;
}

/**
 * Declarative request validation middleware.
 * Accepts `{ body?: {...}, params?: {...}, query?: {...} }`.
 */
const validate = (schema = {}) => {
  return (req, res, next) => {
    const errors = [];

    for (const location of ['params', 'query', 'body']) {
      const rules = schema[location];
      if (!rules) continue;

      const source = req[location] || {};
      for (const [field, rule] of Object.entries(rules)) {
        errors.push(...validateField(field, source[field], rule, location));
      }
    }

    if (errors.length > 0) {
      return next(new AppError(errors[0], 400, { errors }));
    }

    next();
  };
};

module.exports = { validate };
