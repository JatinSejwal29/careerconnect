const User = require('../models/User');
const Company = require('../models/Company');
const CandidateProfile = require('../models/CandidateProfile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');

const isStr = (v) => typeof v === 'string';

// POST /api/auth/register  (public) - only 'candidate' and 'employer' can self-register
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role, companyName } = req.body;
  if (![name, email, password, role].every(isStr)) throw new ApiError(400, 'Name, email, password and role are required');
  if (!['candidate', 'employer'].includes(role)) throw new ApiError(400, "Role must be 'candidate' or 'employer'");
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new ApiError(400, 'Password must be at least 8 characters and contain a letter and a number');
  }
  if (role === 'employer' && (!isStr(companyName) || companyName.trim().length < 2)) {
    throw new ApiError(400, 'Company name is required for employer accounts');
  }

  const user = await User.create({ name, email, password, role });
  try {
    if (role === 'candidate') await CandidateProfile.create({ user: user._id });
    else await Company.create({ owner: user._id, name: companyName, recruiterName: user.name });
  } catch (err) {
    await User.findByIdAndDelete(user._id); // keep database consistent
    throw err;
  }
  res.status(201).json({ success: true, message: 'Registration successful', data: { token: signToken(user._id), user: user.toSafeJSON() } });
});

// POST /api/auth/login (public)
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!isStr(email) || !isStr(password) || !email || !password) throw new ApiError(400, 'Email and password are required');
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  // Same message for unknown email and wrong password: do not reveal which one failed
  if (!user || !(await user.matchPassword(password))) throw new ApiError(401, 'Invalid email or password');
  if (!user.isActive) throw new ApiError(403, 'Your account has been deactivated. Contact the administrator.');
  res.json({ success: true, message: 'Login successful', data: { token: signToken(user._id), user: user.toSafeJSON() } });
});

// POST /api/auth/logout - JWT is stateless, the client deletes the token. Endpoint exists for a clean API.
exports.logout = (req, res) => res.json({ success: true, message: 'Logged out. Please discard the token on the client.' });

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => {
  const data = { user: req.user.toSafeJSON() };
  if (req.user.role === 'employer') data.company = await Company.findOne({ owner: req.user._id });
  res.json({ success: true, data });
});

// PUT /api/auth/password
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!isStr(currentPassword) || !isStr(newPassword)) throw new ApiError(400, 'Current and new password are required');
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw new ApiError(400, 'New password must be at least 8 characters and contain a letter and a number');
  }
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(currentPassword))) throw new ApiError(401, 'Current password is incorrect');
  user.password = newPassword;
  await user.save();
  res.json({ success: true, message: 'Password updated' });
});
