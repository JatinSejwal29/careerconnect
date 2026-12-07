const Application = require('../models/Application');
const Job = require('../models/Job');
const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');

const byStatus = (rows) => {
  const out = { Applied: 0, Shortlisted: 0, Interview: 0, Rejected: 0 };
  rows.forEach((r) => { out[r._id] = r.count; });
  return out;
};

// GET /api/dashboard  (candidate or employer) - role-specific summary from the real database
exports.dashboard = asyncHandler(async (req, res) => {
  const unread = await Notification.countDocuments({ user: req.user._id, isRead: false });

  if (req.user.role === 'candidate') {
    const [rows, recent] = await Promise.all([
      Application.aggregate([{ $match: { candidate: req.user._id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Application.find({ candidate: req.user._id }).select('-notes').sort('-createdAt').limit(5)
        .populate({ path: 'job', select: 'title company', populate: { path: 'company', select: 'name' } }),
    ]);
    const statuses = byStatus(rows);
    return res.json({ success: true, data: { role: 'candidate', total: Object.values(statuses).reduce((a, b) => a + b, 0), statuses, recent, unread } });
  }

  // employer
  const jobs = await Job.find({ postedBy: req.user._id }).select('_id isPublished');
  const jobIds = jobs.map((j) => j._id);
  const [rows, recent] = await Promise.all([
    Application.aggregate([{ $match: { job: { $in: jobIds } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Application.find({ job: { $in: jobIds } }).sort('-createdAt').limit(6).populate('candidate', 'name').populate('job', 'title'),
  ]);
  const statuses = byStatus(rows);
  res.json({ success: true, data: { role: 'employer', totalJobs: jobs.length, activeJobs: jobs.filter((j) => j.isPublished).length,
    totalApplicants: Object.values(statuses).reduce((a, b) => a + b, 0), statuses, recent, unread } });
});
