import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { errMsg } from '../api';

export default function Login() {
  const { login } = useAuth();
  const { toast } = useUI();
  const nav = useNavigate();
  const loc = useLocation();
  const [sp] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(sp.get('expired') ? 'Your session expired. Please log in again.' : '');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter a valid email address');
    if (!form.password) return setError('Enter your password');
    setBusy(true);
    try {
      const u = await login(form.email, form.password);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
      nav(loc.state?.from || homeFor(u.role), { replace: true });
    } catch (err) { setError(errMsg(err)); }
    finally { setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="card auth-card form" onSubmit={submit} noValidate>
        <h1>Log in</h1>
        <p className="muted">Welcome back to CareerConnect.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <label className="field"><span className="field-label">Email</span><input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="field"><span className="field-label">Password</span><input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted center">New here? <Link className="link" to="/register">Create an account</Link></p>
      </form>
    </div>
  );
}
