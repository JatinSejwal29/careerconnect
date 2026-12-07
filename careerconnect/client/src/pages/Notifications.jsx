import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useFetch, PageLoader, ErrorBox, Empty, PageHead, timeAgo } from '../components/common';

export default function Notifications() {
  const { user } = useAuth();
  const { toast } = useUI();
  const nav = useNavigate();
  const { data, loading, error, reload } = useFetch('/notifications');

  const open = async (n) => {
    try { if (!n.isRead) await api.patch(`/notifications/${n._id}/read`); } catch { /* ignore */ }
    if (n.application) nav(user.role === 'candidate' ? `/candidate/applications/${n.application}` : `/recruiter/applicants/${n.application}`);
    else reload();
  };
  const readAll = async () => { try { await api.patch('/notifications/read-all'); toast.success('All marked as read'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async (id) => { try { await api.delete(`/notifications/${id}`); reload(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <div className="container section narrow">
      <PageHead title="Notifications" sub={data ? `${data.unreadCount} unread` : ''}>
        {data?.unreadCount > 0 && <button className="btn btn-ghost" onClick={readAll}>Mark all as read</button>}
      </PageHead>
      {loading ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.notifications.length === 0 ? (
        <Empty title="You're all caught up" text="Updates about your applications will appear here." />
      ) : (
        <ul className="notif-list">
          {data.notifications.map((n) => (
            <li key={n._id} className={`notif ${n.isRead ? '' : 'unread'}`}>
              <button className="notif-body" onClick={() => open(n)}>
                <strong>{n.title}</strong><span>{n.message}</span><span className="muted small">{timeAgo(n.createdAt)}</span>
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => remove(n._id)} aria-label="Delete notification">Delete</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
