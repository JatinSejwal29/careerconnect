import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';

// ---------- helpers ----------
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
export const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
export const fmtSalary = (j) => {
  const f = (n) => Number(n).toLocaleString('en-IN');
  if (j.salaryMin == null && j.salaryMax == null) return 'Not disclosed';
  const range = j.salaryMin != null && j.salaryMax != null ? `${f(j.salaryMin)} – ${f(j.salaryMax)}` : f(j.salaryMin ?? j.salaryMax);
  return `${range}${j.salaryNote ? ' ' + j.salaryNote : ''}`;
};
export const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

// ---------- data hook ----------
export function useFetch(url, params, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const key = JSON.stringify(params || {});
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const r = await api.get(url, { params: JSON.parse(key) }); setData(r.data.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [url, key]); // eslint-disable-line
  useEffect(() => { load(); }, [load, ...deps]); // eslint-disable-line
  return { data, loading, error, reload: load, setData };
}

// ---------- UI pieces ----------
export const PageLoader = () => <div className="center-pad"><div className="spinner" aria-label="Loading" /></div>;

export const ErrorBox = ({ message, onRetry }) => (
  <div className="alert alert-error">{message}{onRetry && <button className="btn btn-sm btn-ghost" onClick={onRetry}>Retry</button>}</div>
);

export const Empty = ({ title, text, action }) => (
  <div className="empty">
    <div className="empty-mark" aria-hidden="true">∅</div>
    <h3>{title}</h3>
    {text && <p className="muted">{text}</p>}
    {action}
  </div>
);

export const StatusBadge = ({ status }) => <span className={`badge st-${String(status).toLowerCase()}`}>{status}</span>;

export const PageHead = ({ title, sub, children }) => (
  <div className="page-head">
    <div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
    <div className="row gap">{children}</div>
  </div>
);

export function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="pager">
      <button className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>← Previous</button>
      <span className="muted">Page {page} of {pages}</span>
      <button className="btn btn-sm btn-ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next →</button>
    </div>
  );
}

export const CompanyMark = ({ company, size = 44 }) => (
  company?.logo?.url
    ? <img className="logo" style={{ width: size, height: size }} src={company.logo.url} alt={`${company.name} logo`} />
    : <div className="logo logo-fallback" style={{ width: size, height: size, fontSize: size * 0.42 }}>{(company?.name || '?').trim()[0]?.toUpperCase()}</div>
);

export function JobCard({ job }) {
  const c = job.company || {};
  return (
    <Link to={`/jobs/${job._id}`} className="card job-card">
      <CompanyMark company={c} />
      <div className="job-main">
        <h3>{job.title}</h3>
        <p className="muted">{c.name}{c.isVerified && <span className="verified" title="Verified company"> ✓ Verified</span>}</p>
        <div className="chips">
          <span className="chip chip-type">{job.type}</span>
          <span className="chip">{job.workMode}</span>
          <span className="chip">{job.location}</span>
          <span className="chip">{job.experienceLevel}</span>
        </div>
        {job.skills?.length > 0 && <p className="skills-line">{job.skills.slice(0, 5).join(' · ')}</p>}
      </div>
      <div className="job-side">
        <strong>{fmtSalary(job)}</strong>
        <span className="muted small">{job.deadline ? `Apply by ${fmtDate(job.deadline)}` : 'Open until filled'}</span>
        <span className="muted small">{timeAgo(job.createdAt)}</span>
      </div>
    </Link>
  );
}

// Reusable form field
export const Field = ({ label, hint, children, error }) => (
  <label className="field">
    <span className="field-label">{label}</span>
    {children}
    {hint && <span className="hint">{hint}</span>}
    {error && <span className="field-error">{error}</span>}
  </label>
);
