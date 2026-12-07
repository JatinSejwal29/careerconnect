const mongoose = require('mongoose');

const JOB_TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract'];
const WORK_MODES = ['On-site', 'Remote', 'Hybrid'];
const EXPERIENCE_LEVELS = ['Fresher', '1-3 years', '3-5 years', '5+ years'];

const jobSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // ownership
    title: { type: String, required: [true, 'Job title is required'], trim: true, minlength: [3, 'Job title is too short'], maxlength: 120 },
    description: { type: String, required: [true, 'Job description is required'], trim: true, minlength: [20, 'Description must be at least 20 characters'], maxlength: 6000 },
    type: { type: String, enum: { values: JOB_TYPES, message: `Job type must be one of: ${JOB_TYPES.join(', ')}` }, required: [true, 'Job type is required'] },
    workMode: { type: String, enum: { values: WORK_MODES, message: `Work mode must be one of: ${WORK_MODES.join(', ')}` }, default: 'On-site' },
    location: { type: String, required: [true, 'Location is required'], trim: true },
    salaryMin: { type: Number, min: [0, 'Salary cannot be negative'] },
    salaryMax: {
      type: Number, min: [0, 'Salary cannot be negative'],
      validate: { validator: function (v) { return v == null || this.salaryMin == null || v >= this.salaryMin; }, message: 'Maximum salary must be greater than minimum salary' },
    },
    salaryNote: { type: String, trim: true, default: '' }, // e.g. "per month", "INR per year", "stipend"
    skills: [{ type: String, trim: true }],
    eligibility: { type: String, trim: true, default: '', maxlength: 1000 },
    experienceLevel: { type: String, enum: { values: EXPERIENCE_LEVELS, message: `Experience must be one of: ${EXPERIENCE_LEVELS.join(', ')}` }, default: 'Fresher' },
    deadline: { type: Date },
    isPublished: { type: Boolean, default: true },
    reports: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: { type: String, trim: true, maxlength: 500 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

jobSchema.index({ isPublished: 1, createdAt: -1 });
jobSchema.index({ postedBy: 1 });
jobSchema.index({ company: 1 });
jobSchema.index({ type: 1, workMode: 1, experienceLevel: 1 });
jobSchema.index({ title: 'text', description: 'text', skills: 'text' });

jobSchema.statics.JOB_TYPES = JOB_TYPES;
jobSchema.statics.WORK_MODES = WORK_MODES;
jobSchema.statics.EXPERIENCE_LEVELS = EXPERIENCE_LEVELS;

module.exports = mongoose.model('Job', jobSchema);
