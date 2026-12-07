import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFetch, JobCard, PageLoader, Empty } from '../components/common';
import { useAuth, homeFor } from '../context/AuthContext';

export default function Landing() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const { data, loading } = useFetch('/jobs', { limit: 5 });

  const search = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (location.trim()) p.set('location', location.trim());
    nav(`/jobs?${p}`);
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-in">
          <div>
            <h1 className="hero-title">Your next role is already hiring.</h1>
            <p className="hero-sub">Search verified openings, apply with your PDF resume, and watch every application move from Applied to Interview in one place.</p>
            <form className="hero-search" onSubmit={search}>
              <input aria-label="Keyword" placeholder="Role, skill or company" value={q} onChange={(e) => setQ(e.target.value)} />
              <input aria-label="Location" placeholder="City or 'Remote'" value={location} onChange={(e) => setLocation(e.target.value)} />
              <button className="btn btn-primary" type="submit">Search jobs</button>
            </form>
            <div className="quick">
              <span className="muted">Popular:</span>
              {['React', 'Node.js', 'Python', 'Design'].map((s) => <Link key={s} to={`/jobs?q=${s}`} className="chip chip-link">{s}</Link>)}
              <Link to="/jobs?type=Internship" className="chip chip-link">Internships</Link>
            </div>
          </div>
          <aside className="hero-panel" aria-label="Latest openings">
            <div className="row between"><h2>Latest openings</h2>{data && <span className="muted small">{data.total} live</span>}</div>
            {loading ? <PageLoader /> : data?.jobs?.length ? (
              <ul className="mini-list">
                {data.jobs.map((j) => (
                  <li key={j._id}><Link to={`/jobs/${j._id}`}><strong>{j.title}</strong><span className="muted small">{j.company?.name} · {j.location} · {j.type}</span></Link></li>
                ))}
              </ul>
            ) : <p className="muted">No openings yet. Check back soon.</p>}
            <Link to="/jobs" className="btn btn-ghost btn-block">See all jobs</Link>
          </aside>
        </div>
      </section>

      <section className="container section">
        <h2>How CareerConnect works</h2>
        <div className="grid-3">
          <div className="card"><h3>Candidates</h3><p className="muted">Build a profile once, upload your resume, and apply in a single click. Track every application and get notified when its status changes.</p>{!user && <Link to="/register?role=candidate" className="link">Create a candidate account →</Link>}</div>
          <div className="card"><h3>Recruiters</h3><p className="muted">Publish jobs and internships, review applicants with their resumes, shortlist, schedule interviews and keep private notes.</p>{!user && <Link to="/register?role=employer" className="link">Start hiring →</Link>}</div>
          <div className="card"><h3>Admins</h3><p className="muted">Verify companies, review reported listings and keep the platform clean and trustworthy for everyone.</p></div>
        </div>
        {user && <p><Link className="btn btn-primary" to={homeFor(user.role)}>Go to your dashboard</Link></p>}
      </section>

      <section className="container section">
        <div className="row between wrap"><h2>Fresh from recruiters</h2><Link to="/jobs" className="link">Browse all →</Link></div>
        {loading ? <PageLoader /> : data?.jobs?.length ? <div className="stack">{data.jobs.slice(0, 3).map((j) => <JobCard key={j._id} job={j} />)}</div> : <Empty title="No jobs posted yet" text="Recruiters can post the first listing after signing up." />}
      </section>
    </>
  );
}
