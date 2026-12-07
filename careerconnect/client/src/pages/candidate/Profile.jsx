import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, PageHead, Field, toDateInput } from '../../components/common';

const blankEdu = { institution: '', degree: '', field: '', startYear: '', endYear: '' };
const blankExp = { title: '', company: '', startDate: '', endDate: '', description: '' };

export default function CandProfile() {
  const { user, reload } = useAuth();
  const { toast } = useUI();
  const { data, loading, error, reload: refetch } = useFetch('/candidates/me/profile');
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!data) return;
    const p = data.profile;
    setF({
      name: user.name, headline: p.headline || '', phone: p.phone || '', location: p.location || '', about: p.about || '',
      skills: (p.skills || []).join(', '), portfolioUrl: p.portfolioUrl || '', githubUrl: p.githubUrl || '', linkedinUrl: p.linkedinUrl || '',
      education: (p.education || []).map((e) => ({ ...e, startYear: e.startYear ?? '', endYear: e.endYear ?? '' })),
      experience: (p.experience || []).map((x) => ({ ...x, startDate: toDateInput(x.startDate), endDate: toDateInput(x.endDate) })),
    });
  }, [data]); // eslint-disable-line

  if (loading || !f) return error ? <div className="container section"><ErrorBox message={error} onRetry={refetch} /></div> : <PageLoader />;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setRow = (list, i, k, v) => setF({ ...f, [list]: f[list].map((r, idx) => (idx === i ? { ...r, [k]: v } : r)) });
  const addRow = (list, blank) => setF({ ...f, [list]: [...f[list], { ...blank }] });
  const delRow = (list, i) => setF({ ...f, [list]: f[list].filter((_, idx) => idx !== i) });

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    if (f.name.trim().length < 2) return setErr('Name is required');
    const clean = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== '' && k !== '_id')));
    setSaving(true);
    try {
      await api.put('/candidates/me/profile', { ...f, education: clean(f.education), experience: clean(f.experience) });
      toast.success('Profile saved');
      reload(); refetch();
    } catch (er) { setErr(errMsg(er)); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    finally { setSaving(false); }
  };

  return (
    <div className="container section narrow">
      <PageHead title="My profile" sub={`Profile completeness: ${data.completeness}%`} />
      {err && <div className="alert alert-error" role="alert">{err}</div>}
      <form className="form" onSubmit={save}>
        <section className="card form-sec">
          <h3>Personal details</h3>
          <div className="grid-2">
            <Field label="Full name"><input value={f.name} onChange={set('name')} required /></Field>
            <Field label="Headline"><input value={f.headline} onChange={set('headline')} placeholder="e.g. Final-year CSE student | MERN" maxLength="120" /></Field>
            <Field label="Phone"><input value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" /></Field>
            <Field label="Location"><input value={f.location} onChange={set('location')} placeholder="City, Country" /></Field>
          </div>
          <Field label="About you"><textarea rows="4" maxLength="2000" value={f.about} onChange={set('about')} /></Field>
          <Field label="Skills" hint="Comma separated, e.g. React, Node.js, MongoDB"><input value={f.skills} onChange={set("skills")} placeholder="React, Node.js, MongoDB" /></Field>
        </section>

        <section className="card form-sec">
          <div className="row between"><h3>Education</h3><button type="button" className="btn btn-sm btn-ghost" onClick={() => addRow('education', blankEdu)}>+ Add education</button></div>
          {f.education.length === 0 && <p className="muted">No education added yet.</p>}
          {f.education.map((ed, i) => (
            <div key={i} className="subcard">
              <div className="grid-2">
                <Field label="Institution"><input required value={ed.institution} onChange={(e) => setRow('education', i, 'institution', e.target.value)} /></Field>
                <Field label="Degree"><input required value={ed.degree} onChange={(e) => setRow('education', i, 'degree', e.target.value)} /></Field>
                <Field label="Field of study"><input value={ed.field || ''} onChange={(e) => setRow('education', i, 'field', e.target.value)} /></Field>
                <div className="grid-2">
                  <Field label="Start year"><input type="number" min="1950" max="2100" value={ed.startYear} onChange={(e) => setRow('education', i, 'startYear', e.target.value)} /></Field>
                  <Field label="End year"><input type="number" min="1950" max="2100" value={ed.endYear} onChange={(e) => setRow('education', i, 'endYear', e.target.value)} /></Field>
                </div>
              </div>
              <button type="button" className="linklike danger" onClick={() => delRow('education', i)}>Remove</button>
            </div>
          ))}
        </section>

        <section className="card form-sec">
          <div className="row between"><h3>Experience</h3><button type="button" className="btn btn-sm btn-ghost" onClick={() => addRow('experience', blankExp)}>+ Add experience</button></div>
          {f.experience.length === 0 && <p className="muted">No experience added yet. Freshers can skip this.</p>}
          {f.experience.map((x, i) => (
            <div key={i} className="subcard">
              <div className="grid-2">
                <Field label="Title"><input required value={x.title} onChange={(e) => setRow('experience', i, 'title', e.target.value)} /></Field>
                <Field label="Company"><input required value={x.company} onChange={(e) => setRow('experience', i, 'company', e.target.value)} /></Field>
                <Field label="Start date"><input type="date" value={x.startDate} onChange={(e) => setRow('experience', i, 'startDate', e.target.value)} /></Field>
                <Field label="End date" hint="Leave empty if current"><input type="date" value={x.endDate} onChange={(e) => setRow('experience', i, 'endDate', e.target.value)} /></Field>
              </div>
              <Field label="Description"><textarea rows="2" maxLength="1500" value={x.description || ''} onChange={(e) => setRow('experience', i, 'description', e.target.value)} /></Field>
              <button type="button" className="linklike danger" onClick={() => delRow('experience', i)}>Remove</button>
            </div>
          ))}
        </section>

        <section className="card form-sec">
          <h3>Links</h3>
          <div className="grid-2">
            <Field label="Portfolio"><input type="url" placeholder="https://" value={f.portfolioUrl} onChange={set('portfolioUrl')} /></Field>
            <Field label="GitHub"><input type="url" placeholder="https://github.com/you" value={f.githubUrl} onChange={set('githubUrl')} /></Field>
            <Field label="LinkedIn"><input type="url" placeholder="https://linkedin.com/in/you" value={f.linkedinUrl} onChange={set('linkedinUrl')} /></Field>
          </div>
        </section>
        <div className="row end"><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button></div>
      </form>
    </div>
  );
}
