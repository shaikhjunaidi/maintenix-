const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Inspect express-validator errors and forward a structured 422 AppError if invalid.
 */
function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path || err.param,
    message: err.msg,
  }));

  return next(new AppError(errors[0].message || 'Validation failed.', 422, errors));
}

module.exports = validateRequest;
