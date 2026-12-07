import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, StatusBadge, CompanyMark, fmtDate } from '../../components/common';

const TABS = ['All', 'Applied', 'Shortlisted', 'Interview', 'Rejected'];

export default function MyApplications() {
  const { data, loading, error, reload } = useFetch('/applications/mine');
  const [tab, setTab] = useState('All');
  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /></div>;
  const list = data.applications.filter((a) => tab === 'All' || a.status === tab);

  return (
    <div className="container section">
      <PageHead title="My applications" sub={`${data.applications.length} total`} />
      <div className="tabs" role="tablist">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}{t !== 'All' && ` (${data.applications.filter((a) => a.status === t).length})`}</button>)}
      </div>
      {list.length === 0 ? <Empty title={tab === 'All' ? 'No applications yet' : `Nothing in "${tab}"`} text="Applications you submit will be tracked here." action={<Link to="/jobs" className="btn btn-primary">Browse jobs</Link>} /> : (
        <div className="stack">
          {list.map((a) => (
            <Link key={a._id} to={`/candidate/applications/${a._id}`} className="card row between wrap gap hover">
              <div className="row gap"><CompanyMark company={a.job?.company} /><div><strong>{a.job?.title}</strong><p className="muted">{a.job?.company?.name} · {a.job?.location} · applied {fmtDate(a.createdAt)}</p></div></div>
              <StatusBadge status={a.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
