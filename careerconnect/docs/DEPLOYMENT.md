# Deployment guide (do these steps yourself – they need your accounts)

## 1. MongoDB Atlas (database)
1. Create a free account → **Create cluster (M0 free)**.
2. **Database Access** → Add user (username + password, "Read and write to any database"). Save the password.
3. **Network Access** → Add IP `0.0.0.0/0` (needed for Render's changing IPs).
4. **Connect → Drivers** → copy the string, replace `<password>`, and add the DB name:
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/careerconnect?retryWrites=true&w=majority`
   (special characters in the password must be URL-encoded).

## 2. Cloudinary (resume + logo storage – required in production)
Render's disk is wiped on every redeploy, so uploads must go to Cloudinary.
1. Free account at cloudinary.com → Dashboard → copy Cloud name, API key, API secret.
2. **Settings → Security** → enable **"Allow delivery of PDF and ZIP files"** (otherwise PDF links return 401).

## 3. GitHub
```bash
cd careerconnect
git init && git add . && git commit -m "CareerConnect"
# create an empty repo on github.com, then:
git remote add origin https://github.com/YOU/careerconnect.git
git branch -M main && git push -u origin main
```
`.env` is git-ignored – check `git status` shows no `.env` before pushing.

## 4. Render (backend)
New → **Web Service** → connect repo.
- Root Directory: `server`  · Build: `npm install`  · Start: `npm start`
- Environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (long random), `JWT_EXPIRES_IN=7d`, `CLIENT_URL` (your Vercel URL, set after step 5), `CLOUDINARY_*`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`.
- After first deploy, open Render **Shell** (or run locally with the Atlas `MONGO_URI`) and run `npm run seed` once to create the admin and demo data.
- Test: `https://YOUR-API.onrender.com/api/health`
- Free tier sleeps after inactivity: first request can take ~50 s.

## 5. Vercel (frontend)
New Project → import repo → **Root Directory `client`**, Framework: Vite.
- Environment variable: `VITE_API_URL=https://YOUR-API.onrender.com/api`
- Deploy. Then go back to Render and set `CLIENT_URL` to the Vercel URL (no trailing slash) and redeploy.
`client/vercel.json` already handles page refreshes on React Router URLs.

## 6. Final checks on the live site
Register a candidate → upload PDF → apply → log in as recruiter → shortlist → candidate sees notification. Then add the links to README.md.
