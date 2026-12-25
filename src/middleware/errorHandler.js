import multer from 'multer';
import mongoose from 'mongoose';

export function notFoundHandler(request, _response, next) {
  const error = new Error(`Route not found: ${request.method} ${request.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _request, response, _next) {
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    response.status(tooLarge ? 413 : 400).json({
      message: tooLarge ? 'Student photo must be 5 MB or smaller.' : 'Student photo upload is invalid.',
      ...(error.field ? { details: { [error.field]: error.message } } : {}),
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.fromEntries(Object.entries(error.errors).map(([field, issue]) => [field, issue.message]));
    response.status(400).json({ message: 'Please correct the invalid student information.', details });
    return;
  }

  if (error?.code === 11000) {
    response.status(409).json({
      message: 'A record with this unique value already exists.',
      details: { fields: Object.keys(error.keyValue || {}) },
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    response.status(400).json({ message: `Invalid ${error.path}.` });
    return;
  }

  if (error?.type === 'entity.parse.failed') {
    response.status(400).json({ message: 'Request body contains invalid JSON.' });
    return;
  }
  if (error?.type === 'entity.too.large') {
    response.status(413).json({ message: 'Request body is too large.' });
    return;
  }
  if (error?.type === 'encoding.unsupported') {
    response.status(415).json({ message: 'Request body encoding is not supported.' });
    return;
  }

  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (statusCode >= 500) console.error('Unhandled API error:', error);
  response.status(statusCode).json({
    message: statusCode >= 500 ? 'An unexpected server error occurred.' : error.message,
    ...(error.details ? { details: error.details } : {}),
  });
}
