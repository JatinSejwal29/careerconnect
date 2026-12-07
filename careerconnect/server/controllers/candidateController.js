const CandidateProfile = require('../models/CandidateProfile');
const Application = require('../models/Application');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { saveFile, deleteFile } = require('../utils/storage');

const toSkills = (v) => (Array.isArray(v) ? v : String(v || '').split(','))
  .map((s) => String(s).trim()).filter(Boolean).slice(0, 40);

const getOrCreate = async (userId) =>
  (await CandidateProfile.findOne({ user: userId })) || (await CandidateProfile.create({ user: userId }));

const completeness = (p) => {
  const checks = [p.headline, p.phone, p.location, p.about, p.education?.length, p.skills?.length, p.experience?.length,
    p.githubUrl || p.linkedinUrl || p.portfolioUrl, p.resume?.url];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
};

// GET /api/candidates/me/profile
exports.getMyProfile = asyncHandler(async (req, res) => {
  const profile = await getOrCreate(req.user._id);
  res.json({ success: true, data: { profile, completeness: completeness(profile) } });
});

// PUT /api/candidates/me/profile  (only whitelisted fields are accepted)
exports.updateMyProfile = asyncHandler(async (req, res) => {
  const allowed = ['headline', 'phone', 'location', 'about', 'education', 'experience', 'portfolioUrl', 'githubUrl', 'linkedinUrl'];
  const profile = await getOrCreate(req.user._id);
  for (const key of allowed) if (req.body[key] !== undefined) profile[key] = req.body[key];
  if (req.body.skills !== undefined) profile.skills = toSkills(req.body.skills);
  await profile.save(); // runs schema validation
  if (req.body.name && typeof req.body.name === 'string') {
    req.user.name = req.body.name;
    await req.user.save();
  }
  res.json({ success: true, message: 'Profile updated', data: { profile, completeness: completeness(profile) } });
});

// POST /api/candidates/me/resume   (multipart/form-data, field "resume")
exports.uploadResume = asyncHandler(async (req, res) => {
  const profile = await getOrCreate(req.user._id);
  const oldId = profile.resume?.publicId; // copy the values BEFORE overwriting (nested objects are live references)
  const oldType = profile.resume?.resourceType;
  const saved = await saveFile(req.file, 'resumes', req);
  profile.resume = { url: saved.url, publicId: saved.publicId, resourceType: saved.resourceType, originalName: req.file.originalname, uploadedAt: new Date() };
  await profile.save();
  if (oldId) await deleteFile(oldId, oldType);
  res.status(201).json({ success: true, message: 'Resume uploaded', data: { resume: profile.resume } });
});

// DELETE /api/candidates/me/resume
exports.deleteResume = asyncHandler(async (req, res) => {
  const profile = await getOrCreate(req.user._id);
  if (!profile.resume?.url) throw new ApiError(404, 'No resume to delete');
  await deleteFile(profile.resume.publicId, profile.resume.resourceType);
  profile.resume = undefined;
  await profile.save();
  res.json({ success: true, message: 'Resume deleted' });
});

// GET /api/candidates/:userId  (employer who received an application from this candidate, or admin)
exports.getCandidate = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (req.user.role === 'employer') {
    const Job = require('../models/Job');
    const myJobIds = await Job.find({ postedBy: req.user._id }).distinct('_id');
    const applied = await Application.exists({ candidate: userId, job: { $in: myJobIds } });
    if (!applied) throw new ApiError(403, 'You can only view candidates who applied to your jobs');
  }
  const user = await User.findById(userId).select('name email role');
  if (!user || user.role !== 'candidate') throw new ApiError(404, 'Candidate not found');
  const profile = await CandidateProfile.findOne({ user: userId });
  res.json({ success: true, data: { user, profile } });
});
