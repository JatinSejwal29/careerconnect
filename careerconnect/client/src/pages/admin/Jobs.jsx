import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, Pagination, fmtDate } from '../../components/common';

export default function AdminJobs() {
  const { toast, confirm } = useUI();
  const [sp, setSp] = useSearchParams();
  const reported = sp.get('reported') === 'true';
  const [q, setQ] = useState(''); const [applied, setApplied] = useState(''); const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch('/admin/jobs', { q: applied, reported: reported ? 'true' : '', page, limit: 10 });

  const act = async (fn, msg) => { try { await fn(); toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const del = async (j) => {
    if (!(await confirm({ title: `Remove "${j.title}"?`, message: 'The job and all its applications will be permanently deleted. The recruiter will be notified.', confirmText: 'Remove job' }))) return;
    act(() => api.delete(`/admin/jobs/${j._id}`), 'Job removed');
  };

  return (
    <div className="container section">
      <PageHead title="Job management" sub={data ? `${data.total} job${data.total === 1 ? '' : 's'}` : ''} />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={!reported} className={!reported ? 'on' : ''} onClick={() => { setSp({}); setPage(1); }}>All jobs</button>
        <button role="tab" aria-selected={reported} className={reported ? 'on' : ''} onClick={() => { setSp({ reported: 'true' }); setPage(1); }}>Reported</button>
      </div>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(q.trim()); }}>
        <input placeholder="Search job title" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-primary">Search</button>
      </form>
      {loading && !data ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.jobs.length === 0 ? <Empty title={reported ? 'No reported jobs' : 'No jobs found'} text={reported ? 'Nothing is waiting for review.' : undefined} /> : (
        <>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Job</th><th>Company</th><th>Posted</th><th>Status</th><th>Reports</th><th>Actions</th></tr></thead>
            <tbody>{data.jobs.map((j) => (
              <tr key={j._id}>
                <td data-label="Job"><Link className="link" to={`/jobs/${j._id}`}>{j.title}</Link><div className="muted small">{j.type} · {j.location}</div></td>
                <td data-label="Company">{j.company?.name}</td><td data-label="Posted">{fmtDate(j.createdAt)}</td>
                <td data-label="Status"><span className={`badge ${j.isPublished ? 'st-shortlisted' : 'st-applied'}`}>{j.isPublished ? 'Published' : 'Hidden'}</span></td>
                <td data-label="Reports">{j.reports?.length ? <details><summary>{j.reports.length} report{j.reports.length > 1 ? 's' : ''}</summary><ul className="plain small">{j.reports.map((r) => <li key={r._id}>“{r.reason}” <span className="muted">— {r.user?.name}</span></li>)}</ul></details> : '—'}</td>
                <td data-label="Actions"><div className="row gap wrap">
                  <button className="btn btn-sm btn-ghost" onClick={() => act(() => api.patch(`/admin/jobs/${j._id}/publish`, { isPublished: !j.isPublished }), j.isPublished ? 'Job hidden' : 'Job published')}>{j.isPublished ? 'Hide' : 'Publish'}</button>
                  {j.reports?.length > 0 && <button className="btn btn-sm btn-ghost" onClick={() => act(() => api.patch(`/admin/jobs/${j._id}/dismiss-reports`), 'Reports dismissed')}>Dismiss reports</button>}
                  <button className="btn btn-sm btn-danger" onClick={() => del(j)}>Remove</button>
                </div></td>
              </tr>))}</tbody>
          </table></div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
