import { useState } from 'react';
import api, { errMsg } from '../../api';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, Pagination, CompanyMark } from '../../components/common';

export default function AdminCompanies() {
  const { toast, confirm } = useUI();
  const [q, setQ] = useState(''); const [applied, setApplied] = useState(''); const [verified, setVerified] = useState(''); const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch('/admin/companies', { q: applied, verified, page, limit: 10 });

  const verify = async (c) => { try { await api.patch(`/admin/companies/${c._id}/verify`, { isVerified: !c.isVerified }); toast.success(c.isVerified ? 'Verification removed' : 'Company verified'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const del = async (c) => {
    if (!(await confirm({ title: `Delete ${c.name}?`, message: `This also deletes its ${c.jobCount} job(s) and all their applications.`, confirmText: 'Delete company' }))) return;
    try { await api.delete(`/admin/companies/${c._id}`); toast.success('Company deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="container section">
      <PageHead title="Company management" sub={data ? `${data.total} companies` : ''} />
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(q.trim()); }}>
        <input placeholder="Search company name" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={verified} onChange={(e) => { setVerified(e.target.value); setPage(1); }}><option value="">All</option><option value="true">Verified</option><option value="false">Unverified</option></select>
        <button className="btn btn-primary">Search</button>
      </form>
      {loading && !data ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.companies.length === 0 ? <Empty title="No companies found" /> : (
        <>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Company</th><th>Owner</th><th>Jobs</th><th>Verification</th><th>Actions</th></tr></thead>
            <tbody>{data.companies.map((c) => (
              <tr key={c._id}>
                <td data-label="Company"><div className="row gap"><CompanyMark company={c} size={36} /><div><strong>{c.name}</strong><div className="muted small">{c.location || c.industry || '—'}</div></div></div></td>
                <td data-label="Owner">{c.owner?.name}<div className="muted small">{c.owner?.email}</div></td>
                <td data-label="Jobs">{c.jobCount}</td>
                <td data-label="Verification"><span className={`badge ${c.isVerified ? 'st-shortlisted' : 'st-applied'}`}>{c.isVerified ? 'Verified' : 'Unverified'}</span></td>
                <td data-label="Actions"><div className="row gap wrap"><button className="btn btn-sm btn-ghost" onClick={() => verify(c)}>{c.isVerified ? 'Remove verification' : 'Verify'}</button><button className="btn btn-sm btn-danger" onClick={() => del(c)}>Delete</button></div></td>
              </tr>))}</tbody>
          </table></div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
