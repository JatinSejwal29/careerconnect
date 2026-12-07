import { Link } from 'react-router-dom';
import { useFetch, PageLoader, ErrorBox, PageHead, fmtDate } from '../../components/common';

export default function AdminDashboard() {
  const { data: d, loading, error, reload } = useFetch('/admin/stats');
  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /></div>;
  return (
    <div className="container section">
      <PageHead title="Admin dashboard" sub="Platform overview" />
      <div className="stats">
        <div className="stat"><span>{d.users.total}</span><Link to="/admin/users">Users</Link></div>
        <div className="stat"><span>{d.companies}</span><Link to="/admin/companies">Companies</Link></div>
        <div className="stat"><span>{d.activeJobs}<small>/{d.jobs}</small></span><Link to="/admin/jobs">Live jobs</Link></div>
        <div className="stat"><span>{d.applications}</span>Applications</div>
      </div>
      <div className="grid-2">
        <div className="card">
          <h3>Accounts</h3>
          <dl className="facts"><dt>Candidates</dt><dd>{d.users.candidates}</dd><dt>Employers</dt><dd>{d.users.employers}</dd><dt>Admins</dt><dd>{d.users.admins}</dd></dl>
          {d.reportedJobs > 0 ? <div className="alert alert-warn">{d.reportedJobs} job{d.reportedJobs > 1 ? 's' : ''} reported by users. <Link className="link" to="/admin/jobs?reported=true">Review now →</Link></div> : <p className="muted">No reported jobs waiting for review.</p>}
        </div>
        <div className="card">
          <h3>Newest users</h3>
          <ul className="plain">{d.recentUsers.map((u) => <li key={u._id} className="row between"><span><strong>{u.name}</strong> <span className="muted small">{u.email}</span></span><span className="muted small">{u.role} · {fmtDate(u.createdAt)}</span></li>)}</ul>
        </div>
      </div>
    </div>
  );
}
