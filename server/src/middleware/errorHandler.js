const ApiError = require('../utils/apiError');

function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
}

function errorHandler(err, req, res, next) {
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong';

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    code = err.code || 'ERROR';
    message = err.message;
  } else if (err.code === 'P2002') {
    statusCode = 409;
    code = 'UNIQUE_VIOLATION';
    message = 'A record with this value already exists';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    code = 'NOT_FOUND';
    message = 'Record not found';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON';
  }

  if (statusCode === 500) {
    console.error(err);
  }

  const body = { error: { code, message } };

  if (err.details) {
    body.error.details = err.details;
  }
  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    body.error.stack = err.stack;
  }

  res.status(statusCode).json(body);
}

module.exports = { notFound, errorHandler };
