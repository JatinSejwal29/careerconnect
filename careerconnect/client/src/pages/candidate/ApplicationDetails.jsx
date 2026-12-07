import { Link, useParams } from 'react-router-dom';
import { useFetch, PageLoader, ErrorBox, StatusBadge, CompanyMark, fmtDateTime, fmtDate } from '../../components/common';

export default function ApplicationDetails() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/applications/${id}`);
  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /><Link className="link" to="/candidate/applications">← My applications</Link></div>;
  const a = data.application;

  return (
    <div className="container section narrow">
      <Link className="link" to="/candidate/applications">← My applications</Link>
      <div className="card mt">
        <div className="row between wrap gap">
          <div className="row gap"><CompanyMark company={a.job.company} size={56} /><div><h1>{a.job.title}</h1><p className="muted">{a.job.company?.name} · {a.job.location}</p></div></div>
          <StatusBadge status={a.status} />
        </div>
        <dl className="facts"><dt>Applied on</dt><dd>{fmtDate(a.createdAt)}</dd><dt>Resume sent</dt><dd><a className="link" href={a.resume.url} target="_blank" rel="noreferrer">{a.resume.originalName || 'View resume'}</a></dd></dl>
        {a.coverLetter && (<><h3>Your cover letter</h3><p className="prewrap">{a.coverLetter}</p></>)}
        <h3>Status timeline</h3>
        <ol className="timeline">
          {a.statusHistory.map((h, i) => <li key={i}><StatusBadge status={h.status} /><span className="muted small">{fmtDateTime(h.changedAt)}</span></li>)}
        </ol>
        <Link className="btn btn-ghost" to={`/jobs/${a.job._id}`}>View job posting</Link>
      </div>
    </div>
  );
}
