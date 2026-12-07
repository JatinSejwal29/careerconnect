import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, StatusBadge, fmtDate } from '../../components/common';

export default function CandDashboard() {
  const { user } = useAuth();
  const dash = useFetch('/dashboard');
  const prof = useFetch('/candidates/me/profile');
  if (dash.loading || prof.loading) return <PageLoader />;
  if (dash.error) return <div className="container section"><ErrorBox message={dash.error} onRetry={dash.reload} /></div>;
  const d = dash.data, pct = prof.data?.completeness ?? 0;
  const hasResume = !!prof.data?.profile?.resume?.url;

  return (
    <div className="container section">
      <PageHead title={`Hello, ${user.name.split(' ')[0]}`} sub="Here is where your job search stands."><Link to="/jobs" className="btn btn-primary">Find jobs</Link></PageHead>

      {(pct < 100 || !hasResume) && (
        <div className="card callout">
          <div><strong>Your profile is {pct}% complete</strong><div className="bar"><span style={{ width: `${pct}%` }} /></div>
            <p className="muted">{hasResume ? 'Add the remaining details so recruiters see the full picture.' : 'Upload a PDF resume — you need one before you can apply.'}</p></div>
          <div className="row gap"><Link className="btn btn-ghost" to="/candidate/profile">Edit profile</Link>{!hasResume && <Link className="btn btn-primary" to="/candidate/resume">Upload resume</Link>}</div>
        </div>
      )}

      <div className="stats">
        <div className="stat"><span>{d.total}</span>Applications</div>
        <div className="stat"><span>{d.statuses.Shortlisted}</span>Shortlisted</div>
        <div className="stat"><span>{d.statuses.Interview}</span>Interviews</div>
        <div className="stat"><span>{d.unread}</span><Link to="/notifications">Unread alerts</Link></div>
      </div>

      <div className="row between wrap"><h2>Recent applications</h2><Link to="/candidate/applications" className="link">View all →</Link></div>
      {d.recent.length === 0 ? <Empty title="No applications yet" text="Browse openings and apply in one click." action={<Link to="/jobs" className="btn btn-primary">Browse jobs</Link>} /> : (
        <div className="stack">
          {d.recent.map((a) => (
            <Link key={a._id} to={`/candidate/applications/${a._id}`} className="card row between wrap gap hover">
              <div><strong>{a.job?.title}</strong><p className="muted">{a.job?.company?.name} · applied {fmtDate(a.createdAt)}</p></div>
              <StatusBadge status={a.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
