const mongoose = require('mongoose');

const STATUSES = ['Applied', 'Shortlisted', 'Interview', 'Rejected'];

const applicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    coverLetter: { type: String, trim: true, default: '', maxlength: 3000 },
    // Snapshot of the resume at the time of applying
    resume: { url: { type: String, required: true }, originalName: String },
    status: { type: String, enum: STATUSES, default: 'Applied' },
    statusHistory: [{ status: String, changedAt: { type: Date, default: Date.now } }],
    // Internal recruiter notes: never returned to candidates
    notes: [
      {
        text: { type: String, required: true, trim: true, maxlength: 1000 },
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// A candidate can apply to a job only once. Enforced by the database itself.
applicationSchema.index({ job: 1, candidate: 1 }, { unique: true });
applicationSchema.index({ candidate: 1, createdAt: -1 });
applicationSchema.index({ job: 1, status: 1 });

applicationSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Application', applicationSchema);
