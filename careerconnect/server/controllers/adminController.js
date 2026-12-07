const User = require('../models/User');
const Company = require('../models/Company');
const Job = require('../models/Job');
const Application = require('../models/Application');
const CandidateProfile = require('../models/CandidateProfile');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');
const { deleteFile } = require('../utils/storage');

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const paging = (req) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

// GET /api/admin/stats
exports.stats = asyncHandler(async (req, res) => {
  const [candidates, employers, admins, companies, jobs, activeJobs, applications, reportedJobs, recentUsers] = await Promise.all([
    User.countDocuments({ role: 'candidate' }), User.countDocuments({ role: 'employer' }), User.countDocuments({ role: 'admin' }),
    Company.countDocuments(), Job.countDocuments(), Job.countDocuments({ isPublished: true }), Application.countDocuments(),
    Job.countDocuments({ 'reports.0': { $exists: true } }),
    User.find().sort('-createdAt').limit(5).select('name email role createdAt'),
  ]);
  res.json({ success: true, data: { users: { candidates, employers, admins, total: candidates + employers + admins }, companies, jobs, activeJobs, applications, reportedJobs, recentUsers } });
});

// ---------- Users ----------
// GET /api/admin/users?q=&role=&page=
exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req);
  const filter = {};
  if (req.query.role) filter.role = String(req.query.role);
  if (req.query.q) { const rx = new RegExp(escapeRegex(req.query.q), 'i'); filter.$or = [{ name: rx }, { email: rx }]; }
  const [total, users] = await Promise.all([User.countDocuments(filter), User.find(filter).sort('-createdAt').skip(skip).limit(limit)]);
  res.json({ success: true, data: { users: users.map((u) => u.toSafeJSON()), page, pages: Math.ceil(total / limit), total } });
});

// PATCH /api/admin/users/:id/status  body: { isActive }
exports.setUserStatus = asyncHandler(async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') throw new ApiError(400, 'isActive (true/false) is required');
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (user.role === 'admin') throw new ApiError(400, 'Administrator accounts cannot be deactivated here');
  user.isActive = req.body.isActive;
  await user.save();
  res.json({ success: true, message: user.isActive ? 'User activated' : 'User deactivated', data: { user: user.toSafeJSON() } });
});

const removeJobs = async (jobIds) => {
  await Application.deleteMany({ job: { $in: jobIds } });
  await Job.deleteMany({ _id: { $in: jobIds } });
};

// DELETE /api/admin/users/:id (cascades to the user's related data)
exports.deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (user.role === 'admin') throw new ApiError(400, 'Administrator accounts cannot be deleted');
  if (user.role === 'candidate') {
    const profile = await CandidateProfile.findOne({ user: user._id });
    if (profile?.resume?.publicId) await deleteFile(profile.resume.publicId, profile.resume.resourceType);
    await Promise.all([CandidateProfile.deleteOne({ user: user._id }), Application.deleteMany({ candidate: user._id })]);
  } else if (user.role === 'employer') {
    const jobIds = await Job.find({ postedBy: user._id }).distinct('_id');
    await removeJobs(jobIds);
    await Company.deleteOne({ owner: user._id });
  }
  await Notification.deleteMany({ user: user._id });
  await user.deleteOne();
  res.json({ success: true, message: 'User and related data deleted' });
});

// ---------- Companies ----------
// GET /api/admin/companies
exports.listCompanies = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req);
  const filter = {};
  if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q), 'i');
  if (req.query.verified === 'true' || req.query.verified === 'false') filter.isVerified = req.query.verified === 'true';
  const [total, companies] = await Promise.all([
    Company.countDocuments(filter),
    Company.find(filter).populate('owner', 'name email isActive').sort('-createdAt').skip(skip).limit(limit).lean(),
  ]);
  const counts = await Job.aggregate([{ $match: { company: { $in: companies.map((c) => c._id) } } }, { $group: { _id: '$company', n: { $sum: 1 } } }]);
  const m = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  companies.forEach((c) => { c.jobCount = m[String(c._id)] || 0; });
  res.json({ success: true, data: { companies, page, pages: Math.ceil(total / limit), total } });
});

// PATCH /api/admin/companies/:id/verify  body: { isVerified }
exports.verifyCompany = asyncHandler(async (req, res) => {
  if (typeof req.body.isVerified !== 'boolean') throw new ApiError(400, 'isVerified (true/false) is required');
  const company = await Company.findByIdAndUpdate(req.params.id, { isVerified: req.body.isVerified }, { new: true });
  if (!company) throw new ApiError(404, 'Company not found');
  await notify(company.owner, company.isVerified ? 'Company verified' : 'Verification removed',
    company.isVerified ? `${company.name} is now a verified company.` : `Verification was removed from ${company.name}.`, { type: 'system' });
  res.json({ success: true, message: company.isVerified ? 'Company verified' : 'Verification removed', data: { company } });
});

// DELETE /api/admin/companies/:id (also removes the company's jobs and their applications)
exports.deleteCompany = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  const jobIds = await Job.find({ company: company._id }).distinct('_id');
  await removeJobs(jobIds);
  if (company.logo?.publicId) await deleteFile(company.logo.publicId, company.logo.resourceType);
  await company.deleteOne();
  await notify(company.owner, 'Company removed', 'Your company profile and its jobs were removed by an administrator. You can create a new company profile.', { type: 'system' });
  res.json({ success: true, message: 'Company and its jobs deleted' });
});

// ---------- Jobs ----------
// GET /api/admin/jobs?reported=true&q=
exports.listJobs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req);
  const filter = {};
  if (req.query.reported === 'true') filter['reports.0'] = { $exists: true };
  if (req.query.q) filter.title = new RegExp(escapeRegex(req.query.q), 'i');
  const [total, jobs] = await Promise.all([
    Job.countDocuments(filter),
    Job.find(filter).populate('company', 'name isVerified').populate('reports.user', 'name email').sort('-createdAt').skip(skip).limit(limit),
  ]);
  res.json({ success: true, data: { jobs, page, pages: Math.ceil(total / limit), total } });
});

// PATCH /api/admin/jobs/:id/publish  body: { isPublished }
exports.setJobPublished = asyncHandler(async (req, res) => {
  if (typeof req.body.isPublished !== 'boolean') throw new ApiError(400, 'isPublished (true/false) is required');
  const job = await Job.findByIdAndUpdate(req.params.id, { isPublished: req.body.isPublished }, { new: true });
  if (!job) throw new ApiError(404, 'Job not found');
  res.json({ success: true, message: job.isPublished ? 'Job published' : 'Job hidden from public', data: { job } });
});

// PATCH /api/admin/jobs/:id/dismiss-reports
exports.dismissReports = asyncHandler(async (req, res) => {
  const job = await Job.findByIdAndUpdate(req.params.id, { reports: [] }, { new: true });
  if (!job) throw new ApiError(404, 'Job not found');
  res.json({ success: true, message: 'Reports dismissed', data: { job } });
});

// DELETE /api/admin/jobs/:id
exports.deleteJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new ApiError(404, 'Job not found');
  await removeJobs([job._id]);
  await notify(job.postedBy, 'Job removed', `Your job "${job.title}" was removed by an administrator.`, { type: 'system' });
  res.json({ success: true, message: 'Job and its applications deleted' });
});
