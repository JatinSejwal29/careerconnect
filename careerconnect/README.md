# CareerConnect – Job & Internship Portal (MERN)

A full-stack recruitment platform: candidates build profiles, upload PDF resumes and apply; recruiters post jobs and manage applicants; admins moderate the platform.

**Stack:** React (Vite) · React Router · Axios · Node.js · Express · MongoDB Atlas · Mongoose · JWT · bcryptjs · Multer · Cloudinary
**Deploy:** Vercel (client) · Render (server) · MongoDB Atlas (database)

## Features
- **Auth:** register (candidate / employer), login, logout, bcrypt-hashed passwords, JWT, protected routes, role dashboards, change password.
- **Candidate:** profile (education, skills, experience, GitHub/LinkedIn/portfolio), PDF resume upload, search & filter jobs, apply with cover letter, duplicate-application prevention, application history & status timeline, notifications (read/unread), report a job.
- **Recruiter:** company profile + logo, create/edit/delete/publish/unpublish jobs, applicant list with status filter, view candidate profile + resume, shortlist / interview / reject, private internal notes.
- **Admin:** stats dashboard, user management (activate/deactivate/delete), company verification & deletion, job moderation, reported jobs queue.
- **Security:** role + ownership checks on the backend, validation, helmet, CORS allow-list, login rate limit, PDF signature check + 2 MB limit, NoSQL-injection-safe inputs, `.env` never committed.

## Project structure
```
careerconnect/
├── server/   config/ models/ controllers/ routes/ middleware/ utils/ tests/ app.js server.js
└── client/   src/{pages,components,context,api.js,App.jsx,index.css}
```

## Run locally
Prerequisites: Node 18+, a MongoDB Atlas free cluster (or local MongoDB).

```bash
# 1. Backend
cd server
cp .env.example .env        # then edit .env (MONGO_URI, JWT_SECRET, ADMIN_PASSWORD)
npm install
npm run seed                # creates admin + demo recruiter/candidate + 3 sample jobs
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd client
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                 # http://localhost:5173
```

### Demo credentials (created by `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | value of `ADMIN_EMAIL` in .env (default `admin@careerconnect.com`) | value of `ADMIN_PASSWORD` in .env |
| Recruiter | recruiter@demo.com | Demo@1234 |
| Candidate | candidate@demo.com | Demo@1234 |

> Demo candidate has no resume yet: log in and upload any PDF on the Resume page before applying.

## Environment variables
**server/.env** – `PORT`, `NODE_ENV`, `CLIENT_URL`, `MONGO_URI`, `MONGO_URI_TEST`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
**client/.env** – `VITE_API_URL`

## Testing
```bash
cd server && npm test
```
66 automated API tests (real Express app + real MongoDB). **`MONGO_URI_TEST` database is wiped on every run – never point it at real data.** Covers auth, validation, RBAC, ownership, search/filters, uploads, duplicate applications (including simultaneous requests), notifications, admin actions, cascades, persistence.

## Database design
| Collection | Key fields | Relations / indexes |
|---|---|---|
| User | name, email (unique), password (hash), role, isActive | – |
| CandidateProfile | headline, education[], skills[], experience[], links, resume{url} | `user` → User (unique) |
| Company | name, description, website, logo, recruiter details, isVerified | `owner` → User (unique) |
| Job | title, description, type, workMode, location, salary, skills[], eligibility, experienceLevel, deadline, isPublished, reports[] | `company` → Company, `postedBy` → User; text + filter indexes |
| Application | coverLetter, resume snapshot, status, statusHistory[], notes[] | `job` → Job, `candidate` → User; **unique (job, candidate)** |
| Notification | title, message, type, isRead | `user` → User; index (user, isRead, createdAt) |

All collections have `createdAt` / `updatedAt`. Deleting a job/company/user cascades to dependent data.

## API reference
Base URL `/api`. All responses: `{ "success": true|false, "message": "...", "data": {...} }`. Send `Authorization: Bearer <token>` on protected routes.

### Auth
| Method | Endpoint | Role | Purpose / body |
|---|---|---|---|
| POST | /auth/register | public | `{name,email,password,role:"candidate"\|"employer",companyName?}` |
| POST | /auth/login | public | `{email,password}` → `{token,user}` |
| POST | /auth/logout | public | client discards token |
| GET | /auth/me | any | current user (+company for employers) |
| PUT | /auth/password | any | `{currentPassword,newPassword}` |

### Candidate
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| GET | /candidates/me/profile | candidate | own profile + completeness |
| PUT | /candidates/me/profile | candidate | update profile fields |
| POST | /candidates/me/resume | candidate | multipart field `resume` (PDF ≤ 2 MB) |
| DELETE | /candidates/me/resume | candidate | delete resume |
| GET | /candidates/:userId | employer*, admin | view applicant profile (*only if they applied to your job) |

### Company
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| GET | /companies/me | employer | own company |
| PUT | /companies/me | employer | create/update company |
| POST | /companies/me/logo | employer | multipart field `logo` (PNG/JPG/WEBP ≤ 1 MB) |
| GET | /companies/:id | public | company + published jobs |

### Jobs
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| GET | /jobs | public | search: `q,type,location,skills,experience,workMode,sort,page,limit` |
| GET | /jobs/:id | public | job details (unpublished: owner/admin only) |
| POST | /jobs | employer | create job |
| PUT | /jobs/:id | owner | edit job |
| PATCH | /jobs/:id/publish | owner | toggle publish/unpublish |
| DELETE | /jobs/:id | owner | delete job + its applications |
| GET | /jobs/mine/list | employer | own jobs with applicant counts |
| POST | /jobs/:id/report | candidate, employer | `{reason}` report a listing |

Example: `curl "http://localhost:5000/api/jobs?q=react&type=Internship&workMode=Remote"`

### Applications
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | /jobs/:jobId/apply | candidate | `{coverLetter?}` (409 if already applied) |
| GET | /applications/mine | candidate | application history |
| GET | /jobs/:jobId/applications | job owner | applicants (`?status=`) |
| GET | /applications/:id | candidate owner, job owner, admin | details (notes hidden from candidate) |
| PATCH | /applications/:id/status | job owner | `{status:"Shortlisted"\|"Interview"\|"Rejected"}` → notifies candidate |
| POST | /applications/:id/notes | job owner | `{text}` internal note |

### Notifications & dashboard
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| GET | /notifications | any | list + unreadCount (`?unread=true`) |
| PATCH | /notifications/read-all | any | mark all read |
| PATCH | /notifications/:id/read | any | mark one read |
| DELETE | /notifications/:id | any | delete |
| GET | /dashboard | candidate, employer | role-specific summary |

### Admin (all require admin)
| Method | Endpoint | Purpose |
|---|---|---|
| GET | /admin/stats | platform counts |
| GET | /admin/users | `?q,role,page` |
| PATCH | /admin/users/:id/status | `{isActive}` |
| DELETE | /admin/users/:id | delete user + related data |
| GET | /admin/companies | `?q,verified,page` |
| PATCH | /admin/companies/:id/verify | `{isVerified}` |
| DELETE | /admin/companies/:id | delete company + jobs |
| GET | /admin/jobs | `?reported=true,q,page` |
| PATCH | /admin/jobs/:id/publish | `{isPublished}` |
| PATCH | /admin/jobs/:id/dismiss-reports | clear reports |
| DELETE | /admin/jobs/:id | remove job |

HTTP codes used: 200, 201, 400 validation, 401 not logged in, 403 forbidden, 404, 409 duplicate, 500.

## Deployment
See **docs/DEPLOYMENT.md**. Viva preparation: **docs/VIVA_NOTES.md**.

## Live links
- Frontend: _add your Vercel URL here_
- Backend: _add your Render URL here_
