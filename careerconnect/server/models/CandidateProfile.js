const mongoose = require('mongoose');

const url = (label) => ({
  type: String,
  trim: true,
  default: '',
  validate: { validator: (v) => !v || /^https?:\/\/\S+\.\S+/.test(v), message: `${label} must be a valid URL starting with http:// or https://` },
});

const educationSchema = new mongoose.Schema({
  institution: { type: String, required: [true, 'Institution is required'], trim: true },
  degree: { type: String, required: [true, 'Degree is required'], trim: true },
  field: { type: String, trim: true, default: '' },
  startYear: { type: Number, min: 1950, max: 2100 },
  endYear: { type: Number, min: 1950, max: 2100 },
});

const experienceSchema = new mongoose.Schema({
  title: { type: String, required: [true, 'Experience title is required'], trim: true },
  company: { type: String, required: [true, 'Experience company is required'], trim: true },
  startDate: { type: Date },
  endDate: { type: Date },
  description: { type: String, trim: true, default: '', maxlength: 1500 },
});

const candidateProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, trim: true, default: '', maxlength: 120 },
    phone: { type: String, trim: true, default: '', match: [/^$|^[0-9+\-\s()]{7,20}$/, 'Phone number is not valid'] },
    location: { type: String, trim: true, default: '' },
    about: { type: String, trim: true, default: '', maxlength: 2000 },
    education: [educationSchema],
    skills: [{ type: String, trim: true }],
    experience: [experienceSchema],
    portfolioUrl: url('Portfolio link'),
    githubUrl: url('GitHub link'),
    linkedinUrl: url('LinkedIn link'),
    resume: {
      url: String,
      publicId: String,
      resourceType: String,
      originalName: String,
      uploadedAt: Date,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CandidateProfile', candidateProfileSchema);
