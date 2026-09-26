import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sendError } from '../utils/response.js';

export const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `Cannot ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'An unexpected error occurred';
  let errors = Array.isArray(err.errors) ? err.errors : [];

  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
  }

  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `An account with this ${field} already exists`;
    errors = [{ path: field, message: `Duplicate value for ${field}` }];
  }

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
    errors = [{ path: err.path, message: 'Invalid format' }];
  }

  if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}`, err);
  }

  const payload = { status: statusCode, message, errors };

  if (env.NODE_ENV !== 'production' && err.stack) {
    payload.stack = err.stack;
  }

  return sendError(res, payload);
};

export default errorHandler;
