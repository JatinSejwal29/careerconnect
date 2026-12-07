const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const getToken = (req) => {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.split(' ')[1] : null;
};

// protect: user must be logged in (valid JWT) and account must be active.
const protect = asyncHandler(async (req, res, next) => {
  const token = getToken(req);
  if (!token) throw new ApiError(401, 'Not authenticated. Please log in.');
  const decoded = jwt.verify(token, process.env.JWT_SECRET); // throws if invalid/expired
  const user = await User.findById(decoded.id);
  if (!user) throw new ApiError(401, 'The account for this token no longer exists.');
  if (!user.isActive) throw new ApiError(403, 'Your account has been deactivated. Contact the administrator.');
  req.user = user;
  next();
});

// optionalAuth: attaches req.user when a valid token is present, but never blocks.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = getToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user && user.isActive) req.user = user;
    } catch (e) { /* invalid token: treated as a guest */ }
  }
  next();
});

// authorize('admin', 'employer'): role-based access control (RBAC).
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, `Role '${req.user ? req.user.role : 'guest'}' is not allowed to perform this action.`));
  }
  next();
};

module.exports = { protect, optionalAuth, authorize };
