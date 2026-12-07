import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, fmtDate } from '../../components/common';

export default function ManageJobs() {
  const { toast, confirm } = useUI();
  const { data, loading, error, reload } = useFetch('/jobs/mine/list');
  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /></div>;

  const toggle = async (j) => { try { await api.patch(`/jobs/${j._id}/publish`); toast.success(j.isPublished ? 'Job unpublished' : 'Job published'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const del = async (j) => {
    if (!(await confirm({ title: `Delete "${j.title}"?`, message: `This also deletes its ${j.applicantCount} application(s). This cannot be undone.`, confirmText: 'Delete job' }))) return;
    try { await api.delete(`/jobs/${j._id}`); toast.success('Job deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="container section">
      <PageHead title="My jobs" sub={`${data.jobs.length} listing${data.jobs.length === 1 ? '' : 's'}`}><Link to="/recruiter/jobs/new" className="btn btn-primary">Post a job</Link></PageHead>
      {data.jobs.length === 0 ? <Empty title="No jobs yet" text="Post a job or internship to start hiring." action={<Link className="btn btn-primary" to="/recruiter/jobs/new">Post a job</Link>} /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Title</th><th>Type</th><th>Deadline</th><th>Applicants</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {data.jobs.map((j) => (
                <tr key={j._id}>
                  <td data-label="Title"><Link className="link" to={`/jobs/${j._id}`}>{j.title}</Link><div className="muted small">{j.location}</div></td>
                  <td data-label="Type">{j.type}</td>
                  <td data-label="Deadline">{j.deadline ? fmtDate(j.deadline) : '—'}</td>
                  <td data-label="Applicants"><Link className="link" to={`/recruiter/jobs/${j._id}/applicants`}>{j.applicantCount}</Link></td>
                  <td data-label="Status"><span className={`badge ${j.isPublished ? 'st-shortlisted' : 'st-applied'}`}>{j.isPublished ? 'Published' : 'Unpublished'}</span></td>
                  <td data-label="Actions"><div className="row gap wrap">
                    <Link className="btn btn-sm btn-ghost" to={`/recruiter/jobs/${j._id}/applicants`}>Applicants</Link>
                    <Link className="btn btn-sm btn-ghost" to={`/recruiter/jobs/${j._id}/edit`}>Edit</Link>
                    <button className="btn btn-sm btn-ghost" onClick={() => toggle(j)}>{j.isPublished ? 'Unpublish' : 'Publish'}</button>
                    <button className="btn btn-sm btn-danger" onClick={() => del(j)}>Delete</button>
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
