const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

// validateId('id', 'jobId') -> 400 if a URL parameter is not a valid MongoDB ObjectId.
module.exports = (...params) => (req, res, next) => {
  for (const p of params) {
    if (!mongoose.isValidObjectId(req.params[p])) return next(new ApiError(400, `Invalid ${p}`));
  }
  next();
};
