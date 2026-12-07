// Run with: npm run seed
// Creates the admin account (from .env) plus demo employer, candidate and sample jobs.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Company = require('../models/Company');
const CandidateProfile = require('../models/CandidateProfile');
const Job = require('../models/Job');

const days = (n) => new Date(Date.now() + n * 86400000);

(async () => {
  await connectDB();
  const upsertUser = async (data) => {
    let u = await User.findOne({ email: data.email.toLowerCase() });
    if (!u) { u = await User.create(data); console.log(`Created ${data.role}: ${data.email}`); }
    else console.log(`Exists  ${data.role}: ${data.email}`);
    return u;
  };

  await upsertUser({ name: process.env.ADMIN_NAME || 'Platform Admin', email: process.env.ADMIN_EMAIL || 'admin@careerconnect.com', password: process.env.ADMIN_PASSWORD || 'ChangeMe@123', role: 'admin' });

  const emp = await upsertUser({ name: 'Riya Sharma', email: 'recruiter@demo.com', password: 'Demo@1234', role: 'employer' });
  let company = await Company.findOne({ owner: emp._id });
  if (!company) company = await Company.create({ owner: emp._id, name: 'Nimbus Labs', industry: 'Software', location: 'Gurugram, India', website: 'https://example.com',
    description: 'Nimbus Labs builds cloud tooling for logistics teams. Small engineering team, real ownership, mentoring for interns.', recruiterName: 'Riya Sharma', recruiterPhone: '+91 98765 43210', isVerified: true });

  const cand = await upsertUser({ name: 'Aman Verma', email: 'candidate@demo.com', password: 'Demo@1234', role: 'candidate' });
  await CandidateProfile.updateOne({ user: cand._id }, { $setOnInsert: { user: cand._id, headline: 'Final-year CSE student | MERN', location: 'Panipat, India',
    skills: ['React', 'Node.js', 'MongoDB'], about: 'Looking for a full-stack internship.' } }, { upsert: true });

  if (!(await Job.countDocuments({ postedBy: emp._id }))) {
    await Job.insertMany([
      { company: company._id, postedBy: emp._id, title: 'MERN Stack Intern', type: 'Internship', workMode: 'Remote', location: 'Remote (India)', salaryMin: 10000, salaryMax: 15000, salaryNote: 'INR per month stipend',
        skills: ['React', 'Node.js', 'MongoDB'], eligibility: 'Final-year B.Tech/BCA students', experienceLevel: 'Fresher', deadline: days(30),
        description: 'Work with our product team to build dashboards in React and REST APIs in Express. You will ship real features within your first month.' },
      { company: company._id, postedBy: emp._id, title: 'Backend Developer', type: 'Full-time', workMode: 'Hybrid', location: 'Gurugram', salaryMin: 600000, salaryMax: 900000, salaryNote: 'INR per year',
        skills: ['Node.js', 'Express', 'MongoDB', 'AWS'], eligibility: 'B.Tech or equivalent', experienceLevel: '1-3 years', deadline: days(45),
        description: 'Own REST services that power our logistics platform. Write tested, documented APIs and improve database performance.' },
      { company: company._id, postedBy: emp._id, title: 'UI/UX Design Intern', type: 'Internship', workMode: 'On-site', location: 'Gurugram', salaryMin: 8000, salaryMax: 12000, salaryNote: 'INR per month stipend',
        skills: ['Figma', 'UX Research'], eligibility: 'Design students or self-taught designers with a portfolio', experienceLevel: 'Fresher', deadline: days(20),
        description: 'Design onboarding flows and dashboard screens with our product designer, from wireframes to polished prototypes.' },
    ]);
    console.log('Created sample jobs');
  }
  console.log('\nDemo logins:\n  admin      ' + (process.env.ADMIN_EMAIL || 'admin@careerconnect.com') + ' / (ADMIN_PASSWORD in .env)\n  recruiter  recruiter@demo.com / Demo@1234\n  candidate  candidate@demo.com / Demo@1234');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
