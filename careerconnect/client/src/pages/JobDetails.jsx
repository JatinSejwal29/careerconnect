import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useFetch, PageLoader, ErrorBox, CompanyMark, StatusBadge, fmtDate, fmtSalary, timeAgo } from '../components/common';

export default function JobDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useUI();
  const nav = useNavigate();
  const { data, loading, error, reload } = useFetch(`/jobs/${id}`, {}, [user?.id]);
  const [cover, setCover] = useState('');
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');

  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} /><Link to="/jobs" className="link">← Back to jobs</Link></div>;
  const { job, isExpired, application } = data;
  const c = job.company || {};

  const apply = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api.post(`/jobs/${id}/apply`, { coverLetter: cover }); toast.success('Application submitted!'); reload(); }
    catch (err) { toast.error(errMsg(err)); }
    finally { setBusy(false); }
  };
  const report = async (e) => {
    e.preventDefault();
    try { await api.post(`/jobs/${id}/report`, { reason }); toast.success('Thanks, the report was sent to the admins.'); setReporting(false); setReason(''); }
    catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <div className="container section">
      <Link to="/jobs" className="link">← All jobs</Link>
      <div className="split split-wide">
        <article className="card">
          <div className="row gap top">
            <CompanyMark company={c} size={60} />
            <div>
              <h1>{job.title}</h1>
              <p className="muted">{c.name}{c.isVerified && <span className="verified"> ✓ Verified</span>} · {job.location} · posted {timeAgo(job.createdAt)}</p>
            </div>
          </div>
          {!job.isPublished && <div className="alert alert-warn">This job is unpublished and only visible to you.</div>}
          <div className="chips mt"><span className="chip chip-type">{job.type}</span><span className="chip">{job.workMode}</span><span className="chip">{job.experienceLevel}</span></div>

          <h3>About the role</h3>
          <p className="prewrap">{job.description}</p>
          {job.skills?.length > 0 && (<><h3>Skills required</h3><div className="chips">{job.skills.map((s) => <span key={s} className="chip">{s}</span>)}</div></>)}
          {job.eligibility && (<><h3>Eligibility</h3><p className="prewrap">{job.eligibility}</p></>)}
          {c.description && (<><h3>About {c.name}</h3><p className="prewrap">{c.description}</p>{c.website && <a className="link" href={c.website} target="_blank" rel="noreferrer">{c.website}</a>}</>)}
        </article>

        <aside className="card sticky">
          <dl className="facts">
            <dt>Salary / stipend</dt><dd>{fmtSalary(job)}</dd>
            <dt>Application deadline</dt><dd>{job.deadline ? fmtDate(job.deadline) : 'Open until filled'}</dd>
            <dt>Location</dt><dd>{job.location} ({job.workMode})</dd>
          </dl>

          {isExpired ? <div className="alert alert-warn">Applications for this job are closed.</div>
            : !user ? (<><p className="muted">Log in as a candidate to apply.</p><button className="btn btn-primary btn-block" onClick={() => nav('/login', { state: { from: `/jobs/${id}` } })}>Log in to apply</button><Link className="btn btn-ghost btn-block" to="/register?role=candidate">Create account</Link></>)
            : user.role !== 'candidate' ? <p className="muted">Only candidate accounts can apply for jobs.</p>
            : application ? (<div><p>You applied for this job.</p><p>Status: <StatusBadge status={application.status} /></p><Link className="btn btn-ghost btn-block" to="/candidate/applications">View my applications</Link></div>)
            : (
              <form onSubmit={apply} className="form">
                <label className="field"><span className="field-label">Cover letter (optional)</span>
                  <textarea rows="5" maxLength="3000" value={cover} onChange={(e) => setCover(e.target.value)} placeholder="Tell the recruiter why you're a great fit" /></label>
                <p className="hint">Your PDF resume from your profile will be attached. <Link to="/candidate/resume" className="link">Manage resume</Link></p>
                <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Submitting…' : 'Apply now'}</button>
              </form>
            )}

          {user && user.role !== 'admin' && user.id !== job.postedBy && (
            <div className="report">
              {!reporting ? <button className="linklike" onClick={() => setReporting(true)}>Report this job</button> : (
                <form onSubmit={report} className="form">
                  <textarea rows="3" required minLength="5" maxLength="500" placeholder="What is wrong with this listing?" value={reason} onChange={(e) => setReason(e.target.value)} />
                  <div className="row gap"><button className="btn btn-sm btn-danger">Send report</button><button type="button" className="btn btn-sm btn-ghost" onClick={() => setReporting(false)}>Cancel</button></div>
                </form>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
