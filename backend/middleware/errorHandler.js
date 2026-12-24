function notFoundHandler(req, res) {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  // MongoDB duplicate key
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      message: `A record with this ${field} already exists.`,
    });
  }

  // Mongoose validation error
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      message: messages[0] || 'Validation failed.',
      errors: messages,
    });
  }

  // Mongoose invalid ObjectId
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      message: 'Invalid identifier format.',
    });
  }

  // Malformed JSON body
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Invalid JSON payload.',
    });
  }

  const statusCode = err.statusCode || 500;
  if (process.env.NODE_ENV !== 'production') {
    console.error('[ERROR]', err);
  }

  return res.status(statusCode).json({
    message: statusCode >= 500 ? 'An internal server error occurred.' : err.message,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
