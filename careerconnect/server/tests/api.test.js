// End-to-end API tests: real Express app + real MongoDB (database is wiped before running).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_for_tests_only';
require('dotenv').config();
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');

const TEST_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/careerconnect_test';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
const future = (d) => new Date(Date.now() + d * 86400000).toISOString();
const api = () => request(app);
const auth = (t) => ({ Authorization: `Bearer ${t}` });

const S = {}; // shared state between tests (tokens, ids)

describe('CareerConnect API', () => {
  before(async () => {
    await mongoose.connect(TEST_URI);
    await mongoose.connection.dropDatabase();
    await Promise.all([User.init(), Job.init(), Application.init()]); // make sure unique indexes exist
    await User.create({ name: 'Admin', email: 'admin@test.com', password: 'Admin@1234', role: 'admin' });
  });
  after(async () => { await mongoose.disconnect(); });

  describe('Authentication', () => {
    it('registers a candidate', async () => {
      const r = await api().post('/api/auth/register').send({ name: 'Cand One', email: 'Cand1@Test.com', password: 'Passw0rd1', role: 'candidate' });
      assert.equal(r.status, 201); assert.ok(r.body.data.token); assert.equal(r.body.data.user.email, 'cand1@test.com');
      assert.equal(r.body.data.user.password, undefined);
      S.cand1 = r.body.data.token; S.cand1Id = r.body.data.user.id;
    });
    it('registers two employers (each gets a company)', async () => {
      const a = await api().post('/api/auth/register').send({ name: 'Emp A', email: 'empa@test.com', password: 'Passw0rd1', role: 'employer', companyName: 'Alpha Corp' });
      const b = await api().post('/api/auth/register').send({ name: 'Emp B', email: 'empb@test.com', password: 'Passw0rd1', role: 'employer', companyName: 'Beta Inc' });
      assert.equal(a.status, 201); assert.equal(b.status, 201);
      S.empA = a.body.data.token; S.empB = b.body.data.token;
    });
    it('registers a second candidate', async () => {
      const r = await api().post('/api/auth/register').send({ name: 'Cand Two', email: 'cand2@test.com', password: 'Passw0rd1', role: 'candidate' });
      S.cand2 = r.body.data.token; assert.equal(r.status, 201);
    });
    it('stores the password hashed, never plain text', async () => {
      const u = await User.findOne({ email: 'cand1@test.com' }).select('+password');
      assert.notEqual(u.password, 'Passw0rd1'); assert.match(u.password, /^\$2[aby]\$/);
    });
    it('rejects duplicate email (409)', async () => {
      const r = await api().post('/api/auth/register').send({ name: 'Dup', email: 'cand1@test.com', password: 'Passw0rd1', role: 'candidate' });
      assert.equal(r.status, 409);
    });
    it('rejects weak password, bad email, missing fields (400)', async () => {
      assert.equal((await api().post('/api/auth/register').send({ name: 'X Y', email: 'x@test.com', password: 'short', role: 'candidate' })).status, 400);
      assert.equal((await api().post('/api/auth/register').send({ name: 'X Y', email: 'not-an-email', password: 'Passw0rd1', role: 'candidate' })).status, 400);
      assert.equal((await api().post('/api/auth/register').send({})).status, 400);
      assert.equal((await api().post('/api/auth/register').send({ name: 'X Y', email: 'e@test.com', password: 'Passw0rd1', role: 'employer' })).status, 400); // no company name
    });
    it('cannot self-register as admin', async () => {
      const r = await api().post('/api/auth/register').send({ name: 'Hack', email: 'hack@test.com', password: 'Passw0rd1', role: 'admin' });
      assert.equal(r.status, 400);
    });
    it('blocks NoSQL-injection style login payloads', async () => {
      const r = await api().post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
      assert.equal(r.status, 400);
    });
    it('logs in (and fails with wrong password / unknown email)', async () => {
      const ok = await api().post('/api/auth/login').send({ email: 'cand1@test.com', password: 'Passw0rd1' });
      assert.equal(ok.status, 200); assert.ok(ok.body.data.token);
      assert.equal((await api().post('/api/auth/login').send({ email: 'cand1@test.com', password: 'Wrong1234' })).status, 401);
      assert.equal((await api().post('/api/auth/login').send({ email: 'nobody@test.com', password: 'Passw0rd1' })).status, 401);
    });
    it('admin can log in', async () => {
      const r = await api().post('/api/auth/login').send({ email: 'admin@test.com', password: 'Admin@1234' });
      assert.equal(r.status, 200); S.admin = r.body.data.token;
    });
    it('/me requires a valid token', async () => {
      assert.equal((await api().get('/api/auth/me')).status, 401);
      assert.equal((await api().get('/api/auth/me').set(auth('garbage'))).status, 401);
      const r = await api().get('/api/auth/me').set(auth(S.cand1));
      assert.equal(r.status, 200); assert.equal(r.body.data.user.role, 'candidate');
    });
    it('changes password', async () => {
      assert.equal((await api().put('/api/auth/password').set(auth(S.cand2)).send({ currentPassword: 'bad', newPassword: 'NewPass123' })).status, 401);
      assert.equal((await api().put('/api/auth/password').set(auth(S.cand2)).send({ currentPassword: 'Passw0rd1', newPassword: 'NewPass123' })).status, 200);
      assert.equal((await api().post('/api/auth/login').send({ email: 'cand2@test.com', password: 'NewPass123' })).status, 200);
    });
  });

  describe('Role-based access control', () => {
    it('candidate cannot create jobs / open admin routes', async () => {
      assert.equal((await api().post('/api/jobs').set(auth(S.cand1)).send({})).status, 403);
      assert.equal((await api().get('/api/admin/users').set(auth(S.cand1))).status, 403);
      assert.equal((await api().get('/api/admin/stats').set(auth(S.empA))).status, 403);
    });
    it('employer cannot apply or use candidate profile routes', async () => {
      assert.equal((await api().get('/api/candidates/me/profile').set(auth(S.empA))).status, 403);
      assert.equal((await api().get('/api/applications/mine').set(auth(S.empA))).status, 403);
    });
    it('anonymous users cannot access private routes', async () => {
      for (const p of ['/api/notifications', '/api/applications/mine', '/api/dashboard', '/api/jobs/mine/list', '/api/admin/stats'])
        assert.equal((await api().get(p)).status, 401, p);
    });
  });

  describe('Company profile', () => {
    it('employer reads and updates own company', async () => {
      const g = await api().get('/api/companies/me').set(auth(S.empA));
      assert.equal(g.body.data.company.name, 'Alpha Corp'); S.companyA = g.body.data.company._id;
      const u = await api().put('/api/companies/me').set(auth(S.empA)).send({ description: 'We build things.', website: 'https://alpha.example.com', location: 'Delhi' });
      assert.equal(u.status, 200); assert.equal(u.body.data.company.location, 'Delhi');
    });
    it('validates website URL', async () => {
      assert.equal((await api().put('/api/companies/me').set(auth(S.empA)).send({ website: 'not a url' })).status, 400);
    });
    it('uploads a logo, rejects non-images', async () => {
      const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
      const ok = await api().post('/api/companies/me/logo').set(auth(S.empA)).attach('logo', png, { filename: 'l.png', contentType: 'image/png' });
      assert.equal(ok.status, 201); assert.ok(ok.body.data.company.logo.url);
      const bad = await api().post('/api/companies/me/logo').set(auth(S.empA)).attach('logo', PDF, { filename: 'l.pdf', contentType: 'application/pdf' });
      assert.equal(bad.status, 400);
    });
  });

  describe('Jobs (CRUD, ownership, search)', () => {
    const base = { title: 'React Developer', description: 'Build amazing interfaces for our customers every day.', type: 'Full-time', workMode: 'Remote', location: 'Delhi', skills: 'React, Node.js', experienceLevel: 'Fresher', salaryMin: 300000, salaryMax: 500000 };
    it('employer creates jobs', async () => {
      const r = await api().post('/api/jobs').set(auth(S.empA)).send({ ...base, deadline: future(10) });
      assert.equal(r.status, 201); S.job1 = r.body.data.job._id; assert.deepEqual(r.body.data.job.skills, ['React', 'Node.js']);
      const r2 = await api().post('/api/jobs').set(auth(S.empA)).send({ ...base, title: 'Data Science Intern', type: 'Internship', workMode: 'On-site', location: 'Mumbai', skills: ['Python', 'SQL'], deadline: future(5) });
      S.job2 = r2.body.data.job._id;
      const r3 = await api().post('/api/jobs').set(auth(S.empB)).send({ ...base, title: 'Java Engineer', location: 'Pune', skills: 'Java', experienceLevel: '3-5 years' });
      S.jobB = r3.body.data.job._id; assert.equal(r3.status, 201);
    });
    it('validates job input', async () => {
      assert.equal((await api().post('/api/jobs').set(auth(S.empA)).send({ title: 'x' })).status, 400);
      assert.equal((await api().post('/api/jobs').set(auth(S.empA)).send({ ...base, type: 'Weird' })).status, 400);
      assert.equal((await api().post('/api/jobs').set(auth(S.empA)).send({ ...base, salaryMin: 9, salaryMax: 3 })).status, 400);
      assert.equal((await api().post('/api/jobs').set(auth(S.empA)).send({ ...base, deadline: '2020-01-01' })).status, 400);
    });
    it('invalid ids return 400, unknown ids 404', async () => {
      assert.equal((await api().get('/api/jobs/not-an-id')).status, 400);
      assert.equal((await api().get('/api/jobs/64b7f0f0f0f0f0f0f0f0f0f0')).status, 404);
    });
    it('public listing works without login', async () => {
      const r = await api().get('/api/jobs');
      assert.equal(r.status, 200); assert.equal(r.body.data.total, 3);
    });
    it('keyword search (title, skill, company name)', async () => {
      assert.equal((await api().get('/api/jobs?q=react')).body.data.total, 1);
      assert.equal((await api().get('/api/jobs?q=python')).body.data.total, 1);
      assert.equal((await api().get('/api/jobs?q=beta')).body.data.total, 1);
      assert.equal((await api().get('/api/jobs?q=zzzzz')).body.data.total, 0);
    });
    it('filters: type, location, skills, experience, work mode', async () => {
      assert.equal((await api().get('/api/jobs?type=Internship')).body.data.total, 1);
      assert.equal((await api().get('/api/jobs?location=mum')).body.data.total, 1);
      assert.equal((await api().get('/api/jobs?skills=sql')).body.data.total, 1);
      assert.equal((await api().get('/api/jobs?skills=react,java')).body.data.total, 2);
      assert.equal((await api().get('/api/jobs?experience=3-5 years')).body.data.total, 1);
      assert.equal((await api().get('/api/jobs?workMode=Remote')).body.data.total, 2);
      assert.equal((await api().get('/api/jobs?workMode=Remote&type=Full-time&q=java')).body.data.total, 1);
    });
    it('pagination works', async () => {
      const r = await api().get('/api/jobs?limit=2&page=2');
      assert.equal(r.body.data.jobs.length, 1); assert.equal(r.body.data.pages, 2);
    });
    it('regex characters in search do not crash the server', async () => {
      assert.equal((await api().get('/api/jobs?q=(*[')).status, 200);
    });
    it('job details are public and include company', async () => {
      const r = await api().get(`/api/jobs/${S.job1}`);
      assert.equal(r.status, 200); assert.equal(r.body.data.job.company.name, 'Alpha Corp'); assert.equal(r.body.data.job.reports, undefined);
    });
    it("OWNERSHIP: employer B cannot edit/delete/publish/see applicants of employer A's job", async () => {
      assert.equal((await api().put(`/api/jobs/${S.job1}`).set(auth(S.empB)).send({ title: 'Hacked title' })).status, 403);
      assert.equal((await api().delete(`/api/jobs/${S.job1}`).set(auth(S.empB))).status, 403);
      assert.equal((await api().patch(`/api/jobs/${S.job1}/publish`).set(auth(S.empB))).status, 403);
      assert.equal((await api().get(`/api/jobs/${S.job1}/applications`).set(auth(S.empB))).status, 403);
      assert.equal((await Job.findById(S.job1)).title, 'React Developer');
    });
    it('owner edits job', async () => {
      const r = await api().put(`/api/jobs/${S.job1}`).set(auth(S.empA)).send({ title: 'Senior React Developer' });
      assert.equal(r.status, 200); assert.equal(r.body.data.job.title, 'Senior React Developer');
    });
    it('unpublished jobs disappear from public, visible to owner', async () => {
      const t = await api().patch(`/api/jobs/${S.job2}/publish`).set(auth(S.empA));
      assert.equal(t.body.data.job.isPublished, false);
      assert.equal((await api().get('/api/jobs')).body.data.total, 2);
      assert.equal((await api().get(`/api/jobs/${S.job2}`)).status, 404);
      assert.equal((await api().get(`/api/jobs/${S.job2}`).set(auth(S.empA))).status, 200);
      await api().patch(`/api/jobs/${S.job2}/publish`).set(auth(S.empA));
      assert.equal((await api().get('/api/jobs')).body.data.total, 3);
    });
    it('employer lists own jobs with applicant counts', async () => {
      const r = await api().get('/api/jobs/mine/list').set(auth(S.empA));
      assert.equal(r.body.data.jobs.length, 2); assert.equal(r.body.data.jobs[0].applicantCount, 0);
    });
  });

  describe('Candidate profile & resume', () => {
    it('updates profile with education, skills, experience, links', async () => {
      const r = await api().put('/api/candidates/me/profile').set(auth(S.cand1)).send({
        headline: 'MERN developer', phone: '+91 98765 43210', location: 'Panipat', about: 'Eager learner',
        skills: 'React, Node, MongoDB',
        education: [{ institution: 'ABC University', degree: 'B.Tech', field: 'CSE', startYear: 2022, endYear: 2026 }],
        experience: [{ title: 'Intern', company: 'XYZ', description: 'Built APIs' }],
        githubUrl: 'https://github.com/test', linkedinUrl: 'https://linkedin.com/in/test', portfolioUrl: 'https://test.dev' });
      assert.equal(r.status, 200); assert.equal(r.body.data.profile.skills.length, 3); assert.equal(r.body.data.profile.education.length, 1);
    });
    it('rejects invalid URLs and incomplete education', async () => {
      assert.equal((await api().put('/api/candidates/me/profile').set(auth(S.cand1)).send({ githubUrl: 'nope' })).status, 400);
      assert.equal((await api().put('/api/candidates/me/profile').set(auth(S.cand1)).send({ education: [{ field: 'x' }] })).status, 400);
    });
    it('cannot apply without a resume', async () => {
      const r = await api().post(`/api/jobs/${S.job1}/apply`).set(auth(S.cand1)).send({});
      assert.equal(r.status, 400); assert.match(r.body.message, /resume/i);
    });
    it('rejects non-PDF, fake PDF and oversized files', async () => {
      const txt = await api().post('/api/candidates/me/resume').set(auth(S.cand1)).attach('resume', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
      assert.equal(txt.status, 400);
      const fake = await api().post('/api/candidates/me/resume').set(auth(S.cand1)).attach('resume', Buffer.from('not really a pdf'), { filename: 'a.pdf', contentType: 'application/pdf' });
      assert.equal(fake.status, 400);
      const big = await api().post('/api/candidates/me/resume').set(auth(S.cand1)).attach('resume', Buffer.concat([PDF, Buffer.alloc(3 * 1024 * 1024)]), { filename: 'big.pdf', contentType: 'application/pdf' });
      assert.equal(big.status, 400);
      assert.equal((await api().post('/api/candidates/me/resume').set(auth(S.cand1))).status, 400);
    });
    it('uploads a PDF resume and the file is downloadable', async () => {
      const r = await api().post('/api/candidates/me/resume').set(auth(S.cand1)).attach('resume', PDF, { filename: 'cv.pdf', contentType: 'application/pdf' });
      assert.equal(r.status, 201); assert.ok(r.body.data.resume.url);
      const path = new URL(r.body.data.resume.url).pathname;
      const dl = await api().get(path); assert.equal(dl.status, 200);
      const p = await api().get('/api/candidates/me/profile').set(auth(S.cand1));
      assert.equal(p.body.data.profile.resume.originalName, 'cv.pdf'); assert.ok(p.body.data.completeness > 50);
    });
  });

  describe('Resume replacement', () => {
    it('replacing a resume keeps the new file and removes the old one', async () => {
      const fs = require('fs'); const path = require('path');
      const first = (await api().get('/api/candidates/me/profile').set(auth(S.cand1))).body.data.profile.resume.url;
      const second = await api().post('/api/candidates/me/resume').set(auth(S.cand1)).attach('resume', PDF, { filename: 'cv-v2.pdf', contentType: 'application/pdf' });
      assert.equal(second.status, 201);
      assert.equal((await api().get(new URL(second.body.data.resume.url).pathname)).status, 200);
      assert.equal(fs.existsSync(path.join(__dirname, '..', 'uploads', path.basename(first))), false);
    });
  });

  describe('Applications', () => {
    it('candidate applies (with cover letter)', async () => {
      const r = await api().post(`/api/jobs/${S.job1}/apply`).set(auth(S.cand1)).send({ coverLetter: 'I am a great fit.' });
      assert.equal(r.status, 201); S.app1 = r.body.data.application._id; assert.equal(r.body.data.application.status, 'Applied');
      assert.ok(r.body.data.application.resume.url);
    });
    it('DUPLICATE applications are prevented (409)', async () => {
      const r = await api().post(`/api/jobs/${S.job1}/apply`).set(auth(S.cand1)).send({});
      assert.equal(r.status, 409); assert.equal(await Application.countDocuments({ job: S.job1, candidate: S.cand1Id }), 1);
    });
    it('duplicate prevented even under simultaneous requests (database unique index)', async () => {
      await api().post(`/api/jobs/${S.job2}/apply`).set(auth(S.cand1)).send({}).then(() => {});
      const results = await Promise.all([1, 2, 3].map(() => api().post(`/api/jobs/${S.jobB}/apply`).set(auth(S.cand1)).send({})));
      assert.equal(results.filter((r) => r.status === 201).length, 1);
      assert.equal(await Application.countDocuments({ job: S.jobB, candidate: S.cand1Id }), 1);
    });
    it('employer cannot apply; unknown job 404; candidate without resume is blocked', async () => {
      assert.equal((await api().post(`/api/jobs/${S.job1}/apply`).set(auth(S.empB)).send({})).status, 403);
      assert.equal((await api().post('/api/jobs/64b7f0f0f0f0f0f0f0f0f0f0/apply').set(auth(S.cand1)).send({})).status, 404);
      assert.equal((await api().post(`/api/jobs/${S.job1}/apply`).set(auth(S.cand2)).send({})).status, 400);
    });
    it('cannot apply after the deadline', async () => {
      await Job.updateOne({ _id: S.job2 }, { deadline: new Date(Date.now() - 3 * 86400000) });
      await api().post('/api/candidates/me/resume').set(auth(S.cand2)).attach('resume', PDF, { filename: 'c2.pdf', contentType: 'application/pdf' });
      const r = await api().post(`/api/jobs/${S.job2}/apply`).set(auth(S.cand2)).send({});
      assert.equal(r.status, 400); assert.match(r.body.message, /deadline/i);
      assert.equal((await api().get('/api/jobs?q=intern')).body.data.total, 0); // expired jobs hidden from search
    });
    it('job details tell a candidate if they already applied', async () => {
      const r = await api().get(`/api/jobs/${S.job1}`).set(auth(S.cand1));
      assert.equal(r.body.data.application.status, 'Applied');
    });
    it('candidate sees application history (without internal notes)', async () => {
      const r = await api().get('/api/applications/mine').set(auth(S.cand1));
      assert.equal(r.body.data.applications.length, 3); // job1 + job2 + jobB
      assert.equal(r.body.data.applications[0].notes, undefined);
    });
    it('owner employer sees applicants; other employer cannot', async () => {
      const r = await api().get(`/api/jobs/${S.job1}/applications`).set(auth(S.empA));
      assert.equal(r.status, 200); assert.equal(r.body.data.applications.length, 1);
      assert.equal(r.body.data.applications[0].candidate.name, 'Cand One'); assert.equal(r.body.data.applications[0].profile.headline, 'MERN developer');
    });
    it('employer can view the applicant profile; unrelated employer cannot', async () => {
      assert.equal((await api().get(`/api/candidates/${S.cand1Id}`).set(auth(S.empA))).status, 200);
      const c2 = (await User.findOne({ email: 'cand2@test.com' }))._id;
      assert.equal((await api().get(`/api/candidates/${c2}`).set(auth(S.empA))).status, 403);
    });
    it('application details: access limited to candidate, owning employer, admin', async () => {
      assert.equal((await api().get(`/api/applications/${S.app1}`).set(auth(S.cand1))).status, 200);
      assert.equal((await api().get(`/api/applications/${S.app1}`).set(auth(S.empA))).status, 200);
      assert.equal((await api().get(`/api/applications/${S.app1}`).set(auth(S.admin))).status, 200);
      assert.equal((await api().get(`/api/applications/${S.app1}`).set(auth(S.empB))).status, 403);
      assert.equal((await api().get(`/api/applications/${S.app1}`).set(auth(S.cand2))).status, 403);
    });
    it('employer adds internal notes; candidate never sees them', async () => {
      const n = await api().post(`/api/applications/${S.app1}/notes`).set(auth(S.empA)).send({ text: 'Strong portfolio' });
      assert.equal(n.status, 201);
      assert.equal((await api().post(`/api/applications/${S.app1}/notes`).set(auth(S.empA)).send({ text: '  ' })).status, 400);
      assert.equal((await api().post(`/api/applications/${S.app1}/notes`).set(auth(S.empB)).send({ text: 'sneaky' })).status, 403);
      const emp = await api().get(`/api/applications/${S.app1}`).set(auth(S.empA));
      assert.equal(emp.body.data.application.notes.length, 1);
      const cand = await api().get(`/api/applications/${S.app1}`).set(auth(S.cand1));
      assert.equal(cand.body.data.application.notes, undefined);
    });
    it('employer shortlists, interviews, rejects (history recorded); invalid status rejected', async () => {
      const set = (s, t = S.empA) => api().patch(`/api/applications/${S.app1}/status`).set(auth(t)).send({ status: s });
      assert.equal((await set('Shortlisted')).status, 200);
      assert.equal((await set('Interview')).status, 200);
      assert.equal((await set('Interview')).status, 400); // no-op change
      assert.equal((await set('Hired')).status, 400);
      assert.equal((await set('Rejected', S.empB)).status, 403); // another recruiter
      assert.equal((await set('Rejected', S.cand1)).status, 403); // candidate cannot change own status
      assert.equal((await set('Rejected')).status, 200);
      const a = await Application.findById(S.app1);
      assert.deepEqual(a.statusHistory.map((h) => h.status), ['Applied', 'Shortlisted', 'Interview', 'Rejected']);
      await set('Shortlisted');
    });
    it('applicants can be filtered by status', async () => {
      const r = await api().get(`/api/jobs/${S.job1}/applications?status=Shortlisted`).set(auth(S.empA));
      assert.equal(r.body.data.applications.length, 1);
      assert.equal((await api().get(`/api/jobs/${S.job1}/applications?status=Rejected`).set(auth(S.empA))).body.data.applications.length, 0);
    });
  });

  describe('Notifications', () => {
    it('candidate receives status notifications; read/unread works', async () => {
      const r = await api().get('/api/notifications').set(auth(S.cand1));
      assert.equal(r.status, 200); assert.ok(r.body.data.unreadCount >= 4);
      assert.ok(r.body.data.notifications.some((n) => /Shortlisted/i.test(n.message)));
      const id = r.body.data.notifications[0]._id;
      const m = await api().patch(`/api/notifications/${id}/read`).set(auth(S.cand1));
      assert.equal(m.body.data.notification.isRead, true);
      const after = await api().get('/api/notifications').set(auth(S.cand1));
      assert.equal(after.body.data.unreadCount, r.body.data.unreadCount - 1);
    });
    it("a user cannot read or modify someone else's notifications", async () => {
      const r = await api().get('/api/notifications').set(auth(S.cand1));
      const id = r.body.data.notifications[0]._id;
      assert.equal((await api().patch(`/api/notifications/${id}/read`).set(auth(S.cand2))).status, 404);
      assert.equal((await api().delete(`/api/notifications/${id}`).set(auth(S.cand2))).status, 404);
    });
    it('employer is notified of new applications; mark-all-read and delete work', async () => {
      const r = await api().get('/api/notifications').set(auth(S.empA));
      assert.ok(r.body.data.notifications.some((n) => n.type === 'application'));
      const all = await api().patch('/api/notifications/read-all').set(auth(S.empA));
      assert.equal(all.status, 200);
      assert.equal((await api().get('/api/notifications').set(auth(S.empA))).body.data.unreadCount, 0);
      const del = await api().delete(`/api/notifications/${r.body.data.notifications[0]._id}`).set(auth(S.empA));
      assert.equal(del.status, 200);
    });
  });

  describe('Dashboards', () => {
    it('candidate and employer dashboards show real numbers', async () => {
      const c = await api().get('/api/dashboard').set(auth(S.cand1));
      assert.equal(c.body.data.role, 'candidate'); assert.equal(c.body.data.total, 3);
      const e = await api().get('/api/dashboard').set(auth(S.empA));
      assert.equal(e.body.data.role, 'employer'); assert.equal(e.body.data.totalJobs, 2); assert.equal(e.body.data.statuses.Shortlisted, 1);
    });
  });

  describe('Reporting & admin', () => {
    it('candidate reports a job once; reason required; own job cannot be reported', async () => {
      assert.equal((await api().post(`/api/jobs/${S.jobB}/report`).set(auth(S.cand1)).send({ reason: 'x' })).status, 400);
      assert.equal((await api().post(`/api/jobs/${S.jobB}/report`).set(auth(S.cand1)).send({ reason: 'Looks like a scam posting' })).status, 201);
      assert.equal((await api().post(`/api/jobs/${S.jobB}/report`).set(auth(S.cand1)).send({ reason: 'Looks like a scam posting' })).status, 409);
      assert.equal((await api().post(`/api/jobs/${S.jobB}/report`).set(auth(S.empB)).send({ reason: 'my own job report' })).status, 400);
    });
    it('admin dashboard stats', async () => {
      const r = await api().get('/api/admin/stats').set(auth(S.admin));
      assert.equal(r.status, 200); assert.equal(r.body.data.users.candidates, 2); assert.equal(r.body.data.users.employers, 2);
      assert.equal(r.body.data.companies, 2); assert.equal(r.body.data.reportedJobs, 1);
    });
    it('admin lists and searches users', async () => {
      const r = await api().get('/api/admin/users?role=employer'); assert.equal(r.status, 401);
      const ok = await api().get('/api/admin/users?role=employer').set(auth(S.admin));
      assert.equal(ok.body.data.users.length, 2);
      assert.equal((await api().get('/api/admin/users?q=cand1').set(auth(S.admin))).body.data.total, 1);
    });
    it('admin verifies a company (owner is notified)', async () => {
      const r = await api().patch(`/api/admin/companies/${S.companyA}/verify`).set(auth(S.admin)).send({ isVerified: true });
      assert.equal(r.body.data.company.isVerified, true);
      assert.equal((await api().patch(`/api/admin/companies/${S.companyA}/verify`).set(auth(S.admin)).send({})).status, 400);
      const list = await api().get('/api/admin/companies').set(auth(S.admin));
      assert.equal(list.body.data.companies.length, 2); assert.ok(list.body.data.companies.find((c) => c.name === 'Alpha Corp').jobCount === 2);
    });
    it('admin sees reported jobs and can dismiss or remove them', async () => {
      const rep = await api().get('/api/admin/jobs?reported=true').set(auth(S.admin));
      assert.equal(rep.body.data.jobs.length, 1); assert.equal(rep.body.data.jobs[0].reports[0].reason, 'Looks like a scam posting');
      assert.equal((await api().patch(`/api/admin/jobs/${S.jobB}/dismiss-reports`).set(auth(S.admin))).status, 200);
      assert.equal((await api().get('/api/admin/jobs?reported=true').set(auth(S.admin))).body.data.jobs.length, 0);
      const hide = await api().patch(`/api/admin/jobs/${S.jobB}/publish`).set(auth(S.admin)).send({ isPublished: false });
      assert.equal(hide.body.data.job.isPublished, false);
      const del = await api().delete(`/api/admin/jobs/${S.jobB}`).set(auth(S.admin));
      assert.equal(del.status, 200);
      assert.equal(await Job.countDocuments({ _id: S.jobB }), 0);
      assert.equal(await Application.countDocuments({ job: S.jobB }), 0); // cascade
      assert.equal((await api().delete(`/api/admin/jobs/${S.jobB}`).set(auth(S.admin))).status, 404);
    });
    it('admin deactivates a user -> login and existing tokens are blocked; reactivation works', async () => {
      const c2 = (await User.findOne({ email: 'cand2@test.com' }))._id;
      assert.equal((await api().patch(`/api/admin/users/${c2}/status`).set(auth(S.admin)).send({ isActive: false })).status, 200);
      assert.equal((await api().post('/api/auth/login').send({ email: 'cand2@test.com', password: 'NewPass123' })).status, 403);
      assert.equal((await api().get('/api/auth/me').set(auth(S.cand2))).status, 403);
      assert.equal((await api().patch(`/api/admin/users/${c2}/status`).set(auth(S.admin)).send({ isActive: true })).status, 200);
      assert.equal((await api().get('/api/auth/me').set(auth(S.cand2))).status, 200);
    });
    it('admin cannot deactivate or delete admins', async () => {
      const a = (await User.findOne({ role: 'admin' }))._id;
      assert.equal((await api().patch(`/api/admin/users/${a}/status`).set(auth(S.admin)).send({ isActive: false })).status, 400);
      assert.equal((await api().delete(`/api/admin/users/${a}`).set(auth(S.admin))).status, 400);
    });
    it('admin deletes an employer -> company, jobs and applications are removed', async () => {
      const b = (await User.findOne({ email: 'empb@test.com' }))._id;
      assert.equal((await api().delete(`/api/admin/users/${b}`).set(auth(S.admin))).status, 200);
      assert.equal(await mongoose.model('Company').countDocuments({ owner: b }), 0);
      assert.equal(await Job.countDocuments({ postedBy: b }), 0);
    });
    it('owner deletes a job -> its applications are removed', async () => {
      assert.equal((await api().delete(`/api/jobs/${S.job1}`).set(auth(S.empA))).status, 200);
      assert.equal(await Application.countDocuments({ job: S.job1 }), 0);
      assert.equal((await api().get(`/api/jobs/${S.job1}`)).status, 404);
    });
  });

  describe('Errors & persistence', () => {
    it('unknown route returns JSON 404; malformed JSON returns 400', async () => {
      const r = await api().get('/api/nothing'); assert.equal(r.status, 404); assert.equal(r.body.success, false);
      assert.equal((await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json')).status, 400);
    });
    it('health check works', async () => { assert.equal((await api().get('/api/health')).body.status, 'ok'); });
    it('data survives a database reconnect (persistence)', async () => {
      const before = await User.countDocuments();
      await mongoose.disconnect(); await mongoose.connect(TEST_URI);
      assert.equal(await User.countDocuments(), before);
      const login = await api().post('/api/auth/login').send({ email: 'cand1@test.com', password: 'Passw0rd1' });
      assert.equal(login.status, 200);
    });
  });
});
