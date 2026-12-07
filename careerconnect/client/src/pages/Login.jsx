import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { errMsg } from '../api';

// Demo accounts (created by `npm run seed` on the server).
// Set VITE_SHOW_DEMO=false to hide this panel in a real production deployment.
const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO !== 'false';
const DEMOS = [
  { role: 'Candidate', note: 'Search jobs, apply, track status', email: 'candidate@demo.com', password: 'Demo@1234' },
  { role: 'Recruiter', note: 'Post jobs, manage applicants', email: 'recruiter@demo.com', password: 'Demo@1234' },
  { role: 'Admin', note: 'Users, companies, reported jobs', email: import.meta.env.VITE_DEMO_ADMIN_EMAIL || 'admin@careerconnect.com', password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD || 'ChangeMe@123' },
];

export default function Login() {
  const { login } = useAuth();
  const { toast } = useUI();
  const nav = useNavigate();
  const loc = useLocation();
  const [sp] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(sp.get('expired') ? 'Your session expired. Please log in again.' : '');
  const [busy, setBusy] = useState(false);

  const doLogin = async (email, password) => {
    setBusy(true);
    try {
      const u = await login(email, password);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
      nav(loc.state?.from || homeFor(u.role), { replace: true });
    } catch (err) { setError(errMsg(err)); }
    finally { setBusy(false); }
  };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter a valid email address');
    if (!form.password) return setError('Enter your password');
    doLogin(form.email, form.password);
  };

  const useDemo = (d) => { setError(''); setForm({ email: d.email, password: d.password }); doLogin(d.email, d.password); };

  return (
    <div className="auth-wrap">
      <div className="auth-stack">
        <form className="card auth-card form" onSubmit={submit} noValidate>
          <h1>Log in</h1>
          <p className="muted">Welcome back to CareerConnect.</p>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <label className="field"><span className="field-label">Email</span><input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label className="field"><span className="field-label">Password</span><input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          <p className="muted center">New here? <Link className="link" to="/register">Create an account</Link></p>
        </form>

        {SHOW_DEMO && (
          <section className="card demo-card" aria-label="Demo logins">
            <h2>Try the demo</h2>
            <p className="muted small">One click signs you in with a ready-made account.</p>
            <div className="demo-list">
              {DEMOS.map((d) => (
                <div key={d.role} className="demo-item">
                  <div>
                    <strong>{d.role}</strong>
                    <div className="muted small">{d.note}</div>
                    <code className="demo-cred">{d.email} / {d.password}</code>
                  </div>
                  <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => useDemo(d)}>Log in as {d.role.toLowerCase()}</button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
