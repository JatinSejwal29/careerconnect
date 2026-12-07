const Job = require('../models/Job');
const Company = require('../models/Company');
const Application = require('../models/Application');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const toSkills = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((s) => String(s).trim()).filter(Boolean).slice(0, 30);
const FIELDS = ['title', 'description', 'type', 'workMode', 'location', 'salaryMin', 'salaryMax', 'salaryNote', 'eligibility', 'experienceLevel', 'deadline'];

const pick = (body) => {
  const out = {};
  for (const k of FIELDS) {
    if (body[k] === undefined) continue;
    out[k] = body[k] === '' ? undefined : body[k]; // empty string = "not provided"
  }
  if (body.skills !== undefined) out.skills = toSkills(body.skills);
  return out;
};

const checkDeadline = (deadline) => {
  if (deadline && (isNaN(new Date(deadline)) || new Date(deadline) < startOfToday())) {
    throw new ApiError(400, 'Application deadline must be a valid date that is not in the past');
  }
};

const ownJob = async (req) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new ApiError(404, 'Job not found');
  if (!job.postedBy.equals(req.user._id)) throw new ApiError(403, 'You can only manage your own job listings'); // OWNERSHIP CHECK
  return job;
};

// GET /api/jobs  (public) - search, filters, pagination
exports.listJobs = asyncHandler(async (req, res) => {
  const { q, type, location, skills, experience, workMode, sort = 'newest' } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);

  const and = [{ isPublished: true }, { $or: [{ deadline: null }, { deadline: { $gte: startOfToday() } }] }];

  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
    const companyIds = await Company.find({ name: rx }).distinct('_id');
    and.push({ $or: [{ title: rx }, { description: rx }, { skills: rx }, { company: { $in: companyIds } }] });
  }
  if (type) and.push({ type: String(type) });
  if (workMode) and.push({ workMode: String(workMode) });
  if (experience) and.push({ experienceLevel: String(experience) });
  if (location) and.push({ location: new RegExp(escapeRegex(String(location).trim()), 'i') });
  if (skills) {
    const list = String(skills).split(',').map((s) => s.trim()).filter(Boolean);
    if (list.length) and.push({ skills: { $in: list.map((s) => new RegExp(`^${escapeRegex(s)}$`, 'i')) } });
  }

  const sortMap = { newest: { createdAt: -1 }, deadline: { deadline: 1 }, salary: { salaryMax: -1 } };
  const filter = { $and: and };
  const [total, jobs] = await Promise.all([
    Job.countDocuments(filter),
    Job.find(filter).select('-reports').populate('company', 'name logo location isVerified')
      .sort(sortMap[sort] || sortMap.newest).skip((page - 1) * limit).limit(limit),
  ]);
  res.json({ success: true, data: { jobs, page, pages: Math.ceil(total / limit), total } });
});

// GET /api/jobs/:id (public; unpublished jobs only visible to owner/admin)
exports.getJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id).select('-reports').populate('company', 'name description website logo location industry isVerified');
  if (!job) throw new ApiError(404, 'Job not found');
  const privileged = req.user && (req.user.role === 'admin' || job.postedBy.equals(req.user._id));
  if (!job.isPublished && !privileged) throw new ApiError(404, 'Job not found');
  const data = { job, isExpired: !!job.deadline && job.deadline < startOfToday() };
  if (req.user?.role === 'candidate') {
    const a = await Application.findOne({ job: job._id, candidate: req.user._id }).select('status');
    data.application = a || null;
  }
  res.json({ success: true, data });
});

// POST /api/jobs (employer)
exports.createJob = asyncHandler(async (req, res) => {
  const company = await Company.findOne({ owner: req.user._id });
  if (!company) throw new ApiError(400, 'Create your company profile before posting jobs');
  const data = pick(req.body);
  checkDeadline(data.deadline);
  const job = await Job.create({ ...data, company: company._id, postedBy: req.user._id, isPublished: req.body.isPublished !== false });
  res.status(201).json({ success: true, message: 'Job created', data: { job } });
});

// PUT /api/jobs/:id (owner only)
exports.updateJob = asyncHandler(async (req, res) => {
  const job = await ownJob(req);
  const data = pick(req.body);
  if (data.deadline && String(new Date(data.deadline)) !== String(job.deadline)) checkDeadline(data.deadline);
  job.set(data);
  if (req.body.isPublished !== undefined) job.isPublished = !!req.body.isPublished;
  await job.save();
  res.json({ success: true, message: 'Job updated', data: { job } });
});

// PATCH /api/jobs/:id/publish (owner only) - toggle publish/unpublish
exports.togglePublish = asyncHandler(async (req, res) => {
  const job = await ownJob(req);
  job.isPublished = typeof req.body.isPublished === 'boolean' ? req.body.isPublished : !job.isPublished;
  await job.save();
  res.json({ success: true, message: job.isPublished ? 'Job published' : 'Job unpublished', data: { job } });
});

// DELETE /api/jobs/:id (owner only)
exports.deleteJob = asyncHandler(async (req, res) => {
  const job = await ownJob(req);
  await Application.deleteMany({ job: job._id });
  await job.deleteOne();
  res.json({ success: true, message: 'Job and its applications deleted' });
});

// GET /api/jobs/mine/list (employer) - own jobs incl. unpublished, with applicant counts
exports.myJobs = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ postedBy: req.user._id }).select('-reports').sort('-createdAt').lean();
  const counts = await Application.aggregate([
    { $match: { job: { $in: jobs.map((j) => j._id) } } },
    { $group: { _id: '$job', count: { $sum: 1 } } },
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  jobs.forEach((j) => { j.applicantCount = map[String(j._id)] || 0; });
  res.json({ success: true, data: { jobs } });
});

// POST /api/jobs/:id/report (candidate/employer) - flag an inappropriate listing
exports.reportJob = asyncHandler(async (req, res) => {
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 5) throw new ApiError(400, 'Please give a reason (at least 5 characters)');
  const job = await Job.findById(req.params.id);
  if (!job || !job.isPublished) throw new ApiError(404, 'Job not found');
  if (job.postedBy.equals(req.user._id)) throw new ApiError(400, 'You cannot report your own job');
  if (job.reports.some((r) => r.user.equals(req.user._id))) throw new ApiError(409, 'You have already reported this job');
  job.reports.push({ user: req.user._id, reason });
  await job.save();
  res.status(201).json({ success: true, message: 'Report submitted. An administrator will review it.' });
});
