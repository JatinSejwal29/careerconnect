import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { errMsg } from '../api';

export default function Register() {
  const { register } = useAuth();
  const { toast } = useUI();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [form, setForm] = useState({ role: sp.get('role') === 'employer' ? 'employer' : 'candidate', name: '', email: '', password: '', confirm: '', companyName: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Enter your full name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = 'Enter a valid email address';
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) er.password = 'At least 8 characters with a letter and a number';
    if (form.confirm !== form.password) er.confirm = 'Passwords do not match';
    if (form.role === 'employer' && form.companyName.trim().length < 2) er.companyName = 'Enter your company name';
    setErrors(er);
    return !Object.keys(er).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validate()) return;
    setBusy(true);
    try {
      const { confirm, ...payload } = form;
      const u = await register(payload);
      toast.success('Account created. Welcome to CareerConnect!');
      nav(u.role === 'candidate' ? '/candidate/profile' : '/recruiter/company', { replace: true });
    } catch (err) { setError(errMsg(err)); }
    finally { setBusy(false); }
  };

  const F = ({ k, label, type = 'text', auto }) => (
    <label className="field"><span className="field-label">{label}</span>
      <input type={type} autoComplete={auto} value={form[k]} onChange={set(k)} aria-invalid={!!errors[k]} />
      {errors[k] && <span className="field-error">{errors[k]}</span>}</label>
  );

  return (
    <div className="auth-wrap">
      <form className="card auth-card form" onSubmit={submit} noValidate>
        <h1>Create your account</h1>
        <div className="seg" role="tablist" aria-label="Account type">
          {[['candidate', 'I am looking for work'], ['employer', 'I am hiring']].map(([r, l]) => (
            <button type="button" key={r} role="tab" aria-selected={form.role === r} className={form.role === r ? 'on' : ''} onClick={() => setForm({ ...form, role: r })}>{l}</button>
          ))}
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {F({ k: 'name', label: 'Full name', auto: 'name' })}
        {form.role === 'employer' && F({ k: 'companyName', label: 'Company name' })}
        {F({ k: 'email', label: 'Email', type: 'email', auto: 'email' })}
        {F({ k: 'password', label: 'Password', type: 'password', auto: 'new-password' })}
        {F({ k: 'confirm', label: 'Confirm password', type: 'password', auto: 'new-password' })}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Sign up'}</button>
        <p className="muted center">Already registered? <Link className="link" to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
