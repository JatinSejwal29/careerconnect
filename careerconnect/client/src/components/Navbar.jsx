import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import api from '../api';

const LINKS = {
  guest: [['/jobs', 'Browse jobs']],
  candidate: [['/candidate', 'Dashboard', true], ['/jobs', 'Browse jobs'], ['/candidate/applications', 'My applications'], ['/candidate/profile', 'Profile'], ['/candidate/resume', 'Resume']],
  employer: [['/recruiter', 'Dashboard', true], ['/recruiter/jobs', 'My jobs'], ['/recruiter/jobs/new', 'Post a job'], ['/recruiter/company', 'Company']],
  admin: [['/admin', 'Dashboard', true], ['/admin/users', 'Users'], ['/admin/companies', 'Companies'], ['/admin/jobs', 'Jobs']],
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    const load = () => api.get('/notifications', { params: { unread: true } }).then((r) => setUnread(r.data.data.unreadCount)).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [user, loc.pathname]);

  const links = LINKS[user?.role || 'guest'];
  const doLogout = () => { logout(); nav('/'); };

  return (
    <header className="nav">
      <div className="container nav-in">
        <Link to="/" className="brand"><span className="brand-mark">C</span>CareerConnect</Link>
        <button className="burger" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
        <nav className={`nav-links ${open ? 'open' : ''}`}>
          {links.map(([to, label, end]) => <NavLink key={to} to={to} end={!!end}>{label}</NavLink>)}
          <div className="nav-spacer" />
          {user ? (
            <>
              {user.role !== 'admin' && (
                <NavLink to="/notifications" className="bell">Notifications{unread > 0 && <span className="dot">{unread > 99 ? '99+' : unread}</span>}</NavLink>
              )}
              <span className="who">{user.name.split(' ')[0]} <em>{user.role}</em></span>
              <button className="btn btn-sm btn-ghost" onClick={doLogout}>Log out</button>
            </>
          ) : (
            <>
              <Link className="btn btn-sm btn-ghost" to="/login">Log in</Link>
              <Link className="btn btn-sm btn-primary" to="/register">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export const Footer = () => (
  <footer className="footer"><div className="container row between wrap gap"><span>© {new Date().getFullYear()} CareerConnect</span><span className="muted">Jobs and internships, handled properly.</span></div></footer>
);
