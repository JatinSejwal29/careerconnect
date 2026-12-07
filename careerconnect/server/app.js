const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1); // needed behind Render's proxy (correct client IPs + https URLs)

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // allow frontend to show /uploads files
// CLIENT_URL is a comma-separated list. "*" matches one wildcard segment (e.g. Vercel deployment IDs).
const origins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, ''));
const toRegex = (p) => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+') + '$', 'i');
const matchers = origins.map(toRegex);
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || matchers.some((m) => m.test(origin))),
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// Limit brute-force attempts on login/register
if (process.env.NODE_ENV !== 'test') {
  app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { success: false, message: 'Too many attempts. Try again in 15 minutes.' } }));
  app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 30, message: { success: false, message: 'Too many registrations. Try again later.' } }));
}

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => res.json({ success: true, message: 'CareerConnect API is running' }));
app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/candidates', require('./routes/candidateRoutes'));
app.use('/api/companies', require('./routes/companyRoutes'));
app.use('/api/jobs', require('./routes/jobRoutes'));
app.use('/api/applications', require('./routes/applicationRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
