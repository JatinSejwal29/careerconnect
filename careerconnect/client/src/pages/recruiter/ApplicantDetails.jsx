import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, StatusBadge, fmtDate, fmtDateTime } from '../../components/common';

export default function ApplicantDetails() {
  const { id } = useParams();
  const { toast, confirm } = useUI();
  const { data, loading, error, reload } = useFetch(`/applications/${id}`);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /><Link to="/recruiter/jobs" className="link">← My jobs</Link></div>;
  const { application: a, profile: p } = data;

  const setStatus = async (status) => {
    if (status === 'Rejected' && !(await confirm({ title: 'Reject this candidate?', message: 'The candidate will be notified that the application was rejected.', confirmText: 'Reject' }))) return;
    try { await api.patch(`/applications/${id}/status`, { status }); toast.success(`Marked as ${status}`); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const addNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    setBusy(true);
    try { await api.post(`/applications/${id}/notes`, { text: note }); setNote(''); toast.success('Note added'); reload(); } catch (er) { toast.error(errMsg(er)); }
    finally { setBusy(false); }
  };
  const link = (u, label) => u && <a key={label} className="chip chip-link" href={u} target="_blank" rel="noreferrer">{label}</a>;

  return (
    <div className="container section">
      <Link className="link" to={`/recruiter/jobs/${a.job._id}/applicants`}>← Applicants for {a.job.title}</Link>
      <div className="split split-wide mt">
        <div className="stack">
          <article className="card">
            <div className="row between wrap gap"><div><h1>{a.candidate.name}</h1><p className="muted">{p?.headline || 'No headline'} · {a.candidate.email}{p?.phone && ` · ${p.phone}`}{p?.location && ` · ${p.location}`}</p></div><StatusBadge status={a.status} /></div>
            <div className="chips">{link(p?.githubUrl, 'GitHub')}{link(p?.linkedinUrl, 'LinkedIn')}{link(p?.portfolioUrl, 'Portfolio')}</div>
            {p?.about && (<><h3>About</h3><p className="prewrap">{p.about}</p></>)}
            {p?.skills?.length > 0 && (<><h3>Skills</h3><div className="chips">{p.skills.map((s) => <span key={s} className="chip">{s}</span>)}</div></>)}
            {p?.education?.length > 0 && (<><h3>Education</h3><ul className="plain">{p.education.map((e) => <li key={e._id}><strong>{e.degree}{e.field && `, ${e.field}`}</strong><br /><span className="muted">{e.institution}{(e.startYear || e.endYear) && ` · ${e.startYear || ''}–${e.endYear || ''}`}</span></li>)}</ul></>)}
            {p?.experience?.length > 0 && (<><h3>Experience</h3><ul className="plain">{p.experience.map((x) => <li key={x._id}><strong>{x.title}</strong> at {x.company}<br /><span className="muted">{x.startDate ? fmtDate(x.startDate) : ''}{x.endDate ? ` – ${fmtDate(x.endDate)}` : x.startDate ? ' – Present' : ''}</span>{x.description && <p>{x.description}</p>}</li>)}</ul></>)}
          </article>
          <article className="card">
            <h3>Application for {a.job.title}</h3>
            <p className="muted">Applied {fmtDateTime(a.createdAt)}</p>
            {a.coverLetter ? <p className="prewrap">{a.coverLetter}</p> : <p className="muted">No cover letter provided.</p>}
            <a className="btn btn-primary" href={a.resume.url} target="_blank" rel="noreferrer">Open resume (PDF)</a>
          </article>
        </div>

        <aside className="stack">
          <div className="card">
            <h3>Decision</h3>
            <div className="stack-sm">
              <button className="btn btn-block btn-ghost" disabled={a.status === 'Shortlisted'} onClick={() => setStatus('Shortlisted')}>Shortlist</button>
              <button className="btn btn-block btn-ghost" disabled={a.status === 'Interview'} onClick={() => setStatus('Interview')}>Mark for interview</button>
              <button className="btn btn-block btn-danger" disabled={a.status === 'Rejected'} onClick={() => setStatus('Rejected')}>Reject</button>
            </div>
            <h3>History</h3>
            <ol className="timeline">{a.statusHistory.map((h, i) => <li key={i}><StatusBadge status={h.status} /><span className="muted small">{fmtDateTime(h.changedAt)}</span></li>)}</ol>
          </div>
          <div className="card">
            <h3>Internal notes</h3>
            <p className="muted small">Only you can see these. Candidates never do.</p>
            {a.notes?.length ? <ul className="plain notes">{a.notes.map((n) => <li key={n._id}>{n.text}<span className="muted small"> — {n.author?.name || 'You'}, {fmtDateTime(n.createdAt)}</span></li>)}</ul> : <p className="muted">No notes yet.</p>}
            <form onSubmit={addNote} className="form"><textarea rows="3" maxLength="1000" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note about this candidate" /><button className="btn btn-primary" disabled={busy || !note.trim()}>Add note</button></form>
          </div>
        </aside>
      </div>
    </div>
  );
}
