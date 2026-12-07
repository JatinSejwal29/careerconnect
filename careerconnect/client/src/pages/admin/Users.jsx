import { useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, Pagination, fmtDate } from '../../components/common';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const { toast, confirm } = useUI();
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [page, setPage] = useState(1); const [applied, setApplied] = useState('');
  const { data, loading, error, reload } = useFetch('/admin/users', { q: applied, role, page, limit: 10 });

  const toggle = async (u) => {
    if (u.isActive && !(await confirm({ title: `Deactivate ${u.name}?`, message: 'They will no longer be able to log in.', confirmText: 'Deactivate' }))) return;
    try { await api.patch(`/admin/users/${u.id}/status`, { isActive: !u.isActive }); toast.success(u.isActive ? 'User deactivated' : 'User activated'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (u) => {
    if (!(await confirm({ title: `Delete ${u.name}?`, message: 'This permanently deletes the account and related data (profile, applications, company, jobs).', confirmText: 'Delete user' }))) return;
    try { await api.delete(`/admin/users/${u.id}`); toast.success('User deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="container section">
      <PageHead title="User management" sub={data ? `${data.total} users` : ''} />
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(q.trim()); }}>
        <input placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}><option value="">All roles</option><option value="candidate">Candidates</option><option value="employer">Employers</option><option value="admin">Admins</option></select>
        <button className="btn btn-primary">Search</button>
      </form>
      {loading && !data ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.users.length === 0 ? <Empty title="No users found" /> : (
        <>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{data.users.map((u) => (
              <tr key={u.id}>
                <td data-label="Name">{u.name}</td><td data-label="Email">{u.email}</td><td data-label="Role"><span className="chip">{u.role}</span></td><td data-label="Joined">{fmtDate(u.createdAt)}</td>
                <td data-label="Status"><span className={`badge ${u.isActive ? 'st-shortlisted' : 'st-rejected'}`}>{u.isActive ? 'Active' : 'Deactivated'}</span></td>
                <td data-label="Actions">{u.role === 'admin' || u.id === me.id ? <span className="muted small">Protected</span> : (
                  <div className="row gap wrap"><button className="btn btn-sm btn-ghost" onClick={() => toggle(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</button><button className="btn btn-sm btn-danger" onClick={() => del(u)}>Delete</button></div>)}</td>
              </tr>))}</tbody>
          </table></div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
