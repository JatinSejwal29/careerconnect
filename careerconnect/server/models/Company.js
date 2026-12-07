const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true }, // one company per recruiter
    name: { type: String, required: [true, 'Company name is required'], trim: true, minlength: [2, 'Company name is too short'], maxlength: 120 },
    description: { type: String, trim: true, default: '', maxlength: 3000 },
    website: {
      type: String, trim: true, default: '',
      validate: { validator: (v) => !v || /^https?:\/\/\S+\.\S+/.test(v), message: 'Website must be a valid URL starting with http:// or https://' },
    },
    industry: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    logo: { url: String, publicId: String, resourceType: String },
    recruiterName: { type: String, trim: true, default: '' },
    recruiterPhone: { type: String, trim: true, default: '', match: [/^$|^[0-9+\-\s()]{7,20}$/, 'Phone number is not valid'] },
    isVerified: { type: Boolean, default: false }, // set by admin
  },
  { timestamps: true }
);

companySchema.index({ name: 1 });

module.exports = mongoose.model('Company', companySchema);
