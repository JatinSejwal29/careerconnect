const Company = require('../models/Company');
const Job = require('../models/Job');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { saveFile, deleteFile } = require('../utils/storage');

// GET /api/companies/me
exports.getMine = asyncHandler(async (req, res) => {
  const company = await Company.findOne({ owner: req.user._id });
  res.json({ success: true, data: { company } });
});

// PUT /api/companies/me  (create-or-update the recruiter's own company)
exports.updateMine = asyncHandler(async (req, res) => {
  const allowed = ['name', 'description', 'website', 'industry', 'location', 'recruiterName', 'recruiterPhone'];
  let company = await Company.findOne({ owner: req.user._id });
  if (!company) company = new Company({ owner: req.user._id });
  for (const k of allowed) if (req.body[k] !== undefined) company[k] = req.body[k];
  await company.save();
  res.json({ success: true, message: 'Company profile saved', data: { company } });
});

// POST /api/companies/me/logo  (multipart, field "logo")
exports.uploadLogo = asyncHandler(async (req, res) => {
  const company = await Company.findOne({ owner: req.user._id });
  if (!company) throw new ApiError(404, 'Create your company profile first');
  const oldId = company.logo?.publicId;
  const oldType = company.logo?.resourceType;
  const saved = await saveFile(req.file, 'logos', req);
  company.logo = { url: saved.url, publicId: saved.publicId, resourceType: saved.resourceType };
  await company.save();
  if (oldId) await deleteFile(oldId, oldType);
  res.status(201).json({ success: true, message: 'Logo updated', data: { company } });
});

// GET /api/companies/:id (public)
exports.getById = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.params.id).select('-owner');
  if (!company) throw new ApiError(404, 'Company not found');
  const jobs = await Job.find({ company: company._id, isPublished: true }).select('title type location workMode createdAt').sort('-createdAt');
  res.json({ success: true, data: { company, jobs } });
});
