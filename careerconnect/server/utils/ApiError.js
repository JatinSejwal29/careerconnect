// Custom error that carries an HTTP status code. Thrown in controllers,
// caught by the centralized error handler in middleware/error.js.
class ApiError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}
module.exports = ApiError;
