import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, StatusBadge, fmtDate } from '../../components/common';

const TABS = ['All', 'Applied', 'Shortlisted', 'Interview', 'Rejected'];

export default function Applicants() {
  const { jobId } = useParams();
  const { toast } = useUI();
  const [tab, setTab] = useState('All');
  const { data, loading, error, reload } = useFetch(`/jobs/${jobId}/applications`, tab === 'All' ? {} : { status: tab });

  if (loading && !data) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /><Link className="link" to="/recruiter/jobs">← My jobs</Link></div>;

  const setStatus = async (a, status) => {
    try { await api.patch(`/applications/${a._id}/status`, { status }); toast.success(`${a.candidate.name} marked as ${status}`); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="container section">
      <Link className="link" to="/recruiter/jobs">← My jobs</Link>
      <PageHead title={`Applicants: ${data.job.title}`} sub={`${data.applications.length} shown`} />
      <div className="tabs" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      {loading ? <PageLoader /> : data.applications.length === 0 ? <Empty title="No applicants here" text={tab === 'All' ? 'Nobody has applied yet.' : `No applicants are marked "${tab}".`} /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Candidate</th><th>Skills</th><th>Applied</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {data.applications.map((a) => (
                <tr key={a._id}>
                  <td data-label="Candidate"><Link className="link" to={`/recruiter/applicants/${a._id}`}>{a.candidate.name}</Link><div className="muted small">{a.profile?.headline || a.candidate.email}</div></td>
                  <td data-label="Skills">{a.profile?.skills?.slice(0, 4).join(', ') || '—'}</td>
                  <td data-label="Applied">{fmtDate(a.createdAt)}</td>
                  <td data-label="Status"><StatusBadge status={a.status} /></td>
                  <td data-label="Actions"><div className="row gap wrap">
                    <Link className="btn btn-sm btn-ghost" to={`/recruiter/applicants/${a._id}`}>View</Link>
                    {a.status !== 'Shortlisted' && <button className="btn btn-sm btn-ghost" onClick={() => setStatus(a, 'Shortlisted')}>Shortlist</button>}
                    {a.status !== 'Interview' && <button className="btn btn-sm btn-ghost" onClick={() => setStatus(a, 'Interview')}>Interview</button>}
                    {a.status !== 'Rejected' && <button className="btn btn-sm btn-danger" onClick={() => setStatus(a, 'Rejected')}>Reject</button>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
