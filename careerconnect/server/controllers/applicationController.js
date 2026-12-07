const Application = require('../models/Application');
const Job = require('../models/Job');
const CandidateProfile = require('../models/CandidateProfile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

// POST /api/jobs/:jobId/apply (candidate)
exports.apply = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.jobId).populate('company', 'name');
  if (!job || !job.isPublished) throw new ApiError(404, 'Job not found');
  if (job.deadline && job.deadline < startOfToday()) throw new ApiError(400, 'The application deadline for this job has passed');

  const profile = await CandidateProfile.findOne({ user: req.user._id });
  if (!profile?.resume?.url) throw new ApiError(400, 'Please upload your PDF resume in your profile before applying');

  const exists = await Application.exists({ job: job._id, candidate: req.user._id });
  if (exists) throw new ApiError(409, 'You have already applied to this job');

  let application;
  try {
    application = await Application.create({
      job: job._id,
      candidate: req.user._id,
      coverLetter: req.body.coverLetter,
      resume: { url: profile.resume.url, originalName: profile.resume.originalName },
      statusHistory: [{ status: 'Applied' }],
    });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'You have already applied to this job'); // race-condition safety net (unique index)
    throw err;
  }
  await notify(job.postedBy, 'New application', `${req.user.name} applied for "${job.title}".`, { type: 'application', application: application._id, job: job._id });
  res.status(201).json({ success: true, message: 'Application submitted', data: { application } });
});

// GET /api/applications/mine (candidate) - application history
exports.myApplications = asyncHandler(async (req, res) => {
  const applications = await Application.find({ candidate: req.user._id })
    .select('-notes')
    .populate({ path: 'job', select: 'title type location workMode company', populate: { path: 'company', select: 'name logo' } })
    .sort('-createdAt');
  res.json({ success: true, data: { applications } });
});

// GET /api/jobs/:jobId/applications (employer who owns the job)
exports.jobApplicants = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.jobId).select('title postedBy type location');
  if (!job) throw new ApiError(404, 'Job not found');
  if (!job.postedBy.equals(req.user._id)) throw new ApiError(403, 'You can only view applicants for your own jobs');

  const filter = { job: job._id };
  if (req.query.status) filter.status = String(req.query.status);
  const applications = await Application.find(filter).populate('candidate', 'name email').sort('-createdAt').lean();
  const profiles = await CandidateProfile.find({ user: { $in: applications.map((a) => a.candidate._id) } }).select('user headline skills location').lean();
  const pm = Object.fromEntries(profiles.map((p) => [String(p.user), p]));
  applications.forEach((a) => { a.profile = pm[String(a.candidate._id)] || null; });
  res.json({ success: true, data: { job, applications } });
});

// GET /api/applications/:id (candidate owner, job owner, or admin)
exports.getApplication = asyncHandler(async (req, res) => {
  const app = await Application.findById(req.params.id)
    .populate({ path: 'job', select: 'title type location workMode postedBy company description', populate: { path: 'company', select: 'name logo website' } })
    .populate('candidate', 'name email')
    .populate('notes.author', 'name')
    .lean();
  if (!app) throw new ApiError(404, 'Application not found');

  const isCandidate = String(app.candidate._id) === String(req.user._id);
  const isRecruiter = String(app.job.postedBy) === String(req.user._id);
  if (!isCandidate && !isRecruiter && req.user.role !== 'admin') throw new ApiError(403, 'You do not have access to this application');

  if (isCandidate) delete app.notes; // internal notes are never shown to candidates
  const profile = isCandidate ? null : await CandidateProfile.findOne({ user: app.candidate._id }).lean();
  res.json({ success: true, data: { application: app, profile } });
});

// PATCH /api/applications/:id/status (job owner)  body: { status }
exports.updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!Application.STATUSES.includes(status)) throw new ApiError(400, `Status must be one of: ${Application.STATUSES.join(', ')}`);
  const app = await Application.findById(req.params.id).populate({ path: 'job', select: 'title postedBy company', populate: { path: 'company', select: 'name' } });
  if (!app) throw new ApiError(404, 'Application not found');
  if (!app.job.postedBy.equals(req.user._id)) throw new ApiError(403, 'You can only manage applications for your own jobs');
  if (app.status === status) throw new ApiError(400, `Application is already '${status}'`);

  app.status = status;
  app.statusHistory.push({ status });
  await app.save();
  await notify(app.candidate, `Application ${status.toLowerCase()}`,
    `Your application for "${app.job.title}" at ${app.job.company?.name || 'the company'} is now: ${status}.`,
    { type: 'status', application: app._id, job: app.job._id });
  res.json({ success: true, message: `Application marked as ${status}`, data: { application: app } });
});

// POST /api/applications/:id/notes (job owner)  body: { text }
exports.addNote = asyncHandler(async (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text) throw new ApiError(400, 'Note text is required');
  const app = await Application.findById(req.params.id).populate('job', 'postedBy');
  if (!app) throw new ApiError(404, 'Application not found');
  if (!app.job.postedBy.equals(req.user._id)) throw new ApiError(403, 'You can only manage applications for your own jobs');
  app.notes.push({ text, author: req.user._id });
  await app.save();
  const saved = app.notes[app.notes.length - 1];
  res.status(201).json({ success: true, message: 'Note added', data: { note: { _id: saved._id, text: saved.text, createdAt: saved.createdAt, author: { _id: req.user._id, name: req.user.name } } } });
});
