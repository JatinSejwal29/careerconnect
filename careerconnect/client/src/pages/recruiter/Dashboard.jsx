import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, StatusBadge, timeAgo } from '../../components/common';

export default function RecDashboard() {
  const { user, company } = useAuth();
  const { data: d, loading, error, reload } = useFetch('/dashboard');
  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /></div>;

  return (
    <div className="container section">
      <PageHead title={`Hello, ${user.name.split(' ')[0]}`} sub={company ? `Hiring for ${company.name}${company.isVerified ? ' · Verified ✓' : ' · Verification pending'}` : ''}>
        <Link to="/recruiter/jobs/new" className="btn btn-primary">Post a job</Link>
      </PageHead>
      <div className="stats">
        <div className="stat"><span>{d.activeJobs}<small>/{d.totalJobs}</small></span>Live jobs</div>
        <div className="stat"><span>{d.totalApplicants}</span>Total applicants</div>
        <div className="stat"><span>{d.statuses.Applied}</span>Awaiting review</div>
        <div className="stat"><span>{d.statuses.Interview}</span>In interview</div>
      </div>

      <div className="row between wrap"><h2>Newest applicants</h2><Link to="/recruiter/jobs" className="link">Manage jobs →</Link></div>
      {d.recent.length === 0 ? <Empty title="No applicants yet" text={d.totalJobs ? 'Applicants will show up here as soon as candidates apply.' : 'Post your first job to start receiving applications.'} action={!d.totalJobs && <Link className="btn btn-primary" to="/recruiter/jobs/new">Post a job</Link>} /> : (
        <div className="stack">
          {d.recent.map((a) => (
            <Link key={a._id} to={`/recruiter/applicants/${a._id}`} className="card row between wrap gap hover">
              <div><strong>{a.candidate?.name}</strong><p className="muted">{a.job?.title} · {timeAgo(a.createdAt)}</p></div>
              <StatusBadge status={a.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
