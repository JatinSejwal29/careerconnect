import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFetch, JobCard, PageLoader, Empty, ErrorBox, Pagination, PageHead } from '../components/common';

const TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract'];
const MODES = ['On-site', 'Remote', 'Hybrid'];
const EXP = ['Fresher', '1-3 years', '3-5 years', '5+ years'];
const KEYS = ['q', 'type', 'location', 'skills', 'experience', 'workMode', 'sort', 'page'];

export default function Jobs() {
  const [sp, setSp] = useSearchParams();
  const params = Object.fromEntries(KEYS.map((k) => [k, sp.get(k) || '']).filter(([, v]) => v));
  const [form, setForm] = useState({ q: sp.get('q') || '', location: sp.get('location') || '', skills: sp.get('skills') || '' });
  const [showFilters, setShowFilters] = useState(false);
  const { data, loading, error, reload } = useFetch('/jobs', { ...params, limit: 8 });

  useEffect(() => { setForm({ q: sp.get('q') || '', location: sp.get('location') || '', skills: sp.get('skills') || '' }); }, [sp]);

  const update = (patch) => {
    const next = { ...params, ...patch, page: patch.page || '' };
    const s = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => v && s.set(k, v));
    setSp(s);
  };
  const submit = (e) => { e.preventDefault(); update({ q: form.q.trim(), location: form.location.trim(), skills: form.skills.trim() }); };
  const clear = () => { setSp(new URLSearchParams()); };
  const active = Object.keys(params).filter((k) => !['sort', 'page'].includes(k)).length;

  const Select = ({ label, k, options }) => (
    <label className="field"><span className="field-label">{label}</span>
      <select value={params[k] || ''} onChange={(e) => update({ [k]: e.target.value })}>
        <option value="">Any</option>{options.map((o) => <option key={o}>{o}</option>)}
      </select></label>
  );

  return (
    <div className="container section">
      <PageHead title="Browse jobs & internships" sub={data ? `${data.total} opening${data.total === 1 ? '' : 's'} match your search` : 'Searching…'}>
        <label className="inline-select">Sort
          <select value={params.sort || 'newest'} onChange={(e) => update({ sort: e.target.value })}>
            <option value="newest">Newest</option><option value="deadline">Closing soon</option><option value="salary">Highest salary</option>
          </select>
        </label>
        <button className="btn btn-ghost filters-toggle" onClick={() => setShowFilters(!showFilters)}>Filters{active ? ` (${active})` : ''}</button>
      </PageHead>

      <div className="split">
        <aside className={`filters card ${showFilters ? 'open' : ''}`}>
          <form onSubmit={submit} className="form">
            <label className="field"><span className="field-label">Keyword</span><input placeholder="Title, skill, company" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} /></label>
            <label className="field"><span className="field-label">Location</span><input placeholder="e.g. Delhi" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
            <label className="field"><span className="field-label">Skills</span><input placeholder="React, Node.js" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} /><span className="hint">Comma separated, matches any</span></label>
            <button className="btn btn-primary btn-block" type="submit">Apply search</button>
          </form>
          <Select label="Job type" k="type" options={TYPES} />
          <Select label="Work mode" k="workMode" options={MODES} />
          <Select label="Experience" k="experience" options={EXP} />
          {active > 0 && <button className="btn btn-ghost btn-block" onClick={clear}>Clear all filters</button>}
        </aside>

        <section>
          {loading ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.jobs.length === 0 ? (
            <Empty title="No jobs found" text="Try fewer filters or a different keyword." action={active ? <button className="btn btn-primary" onClick={clear}>Clear filters</button> : null} />
          ) : (
            <>
              <div className="stack">{data.jobs.map((j) => <JobCard key={j._id} job={j} />)}</div>
              <Pagination page={data.page} pages={data.pages} onChange={(p) => { update({ page: String(p) }); window.scrollTo({ top: 0 }); }} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
