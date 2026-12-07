import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useUI } from '../../context/UIContext';
import { PageLoader, PageHead, Field, toDateInput } from '../../components/common';

const TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract'];
const MODES = ['On-site', 'Remote', 'Hybrid'];
const EXP = ['Fresher', '1-3 years', '3-5 years', '5+ years'];
const blank = { title: '', description: '', type: 'Full-time', workMode: 'On-site', location: '', salaryMin: '', salaryMax: '', salaryNote: '', skills: '', eligibility: '', experienceLevel: 'Fresher', deadline: '', isPublished: true };

export default function JobForm() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const { toast } = useUI();
  const [f, setF] = useState(blank);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!editing) return;
    api.get(`/jobs/${id}`).then(({ data }) => {
      const j = data.data.job;
      setF({ ...blank, ...j, skills: (j.skills || []).join(', '), deadline: toDateInput(j.deadline), salaryMin: j.salaryMin ?? '', salaryMax: j.salaryMax ?? '' });
    }).catch((e) => setErr(errMsg(e))).finally(() => setLoading(false));
  }, [id, editing]);

  if (loading) return <PageLoader />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.title.trim().length < 3) return setErr('Job title must be at least 3 characters');
    if (f.description.trim().length < 20) return setErr('Description must be at least 20 characters');
    if (!f.location.trim()) return setErr('Location is required');
    if (f.salaryMin !== '' && f.salaryMax !== '' && Number(f.salaryMax) < Number(f.salaryMin)) return setErr('Maximum salary must be greater than minimum salary');
    setSaving(true);
    try {
      const body = { title: f.title, description: f.description, type: f.type, workMode: f.workMode, location: f.location, salaryMin: f.salaryMin, salaryMax: f.salaryMax, salaryNote: f.salaryNote, skills: f.skills, eligibility: f.eligibility, experienceLevel: f.experienceLevel, deadline: f.deadline, isPublished: f.isPublished };
      if (editing) await api.put(`/jobs/${id}`, body); else await api.post('/jobs', body);
      toast.success(editing ? 'Job updated' : 'Job posted');
      nav('/recruiter/jobs');
    } catch (er) { setErr(errMsg(er)); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    finally { setSaving(false); }
  };

  const Sel = ({ k, label, options }) => (<Field label={label}><select value={f[k]} onChange={set(k)}>{options.map((o) => <option key={o}>{o}</option>)}</select></Field>);

  return (
    <div className="container section narrow">
      <PageHead title={editing ? 'Edit job' : 'Post a job or internship'} />
      {err && <div className="alert alert-error" role="alert">{err}</div>}
      <form className="form" onSubmit={submit}>
        <section className="card form-sec">
          <Field label="Job title"><input required value={f.title} onChange={set('title')} placeholder="e.g. MERN Stack Intern" maxLength="120" /></Field>
          <div className="grid-2">
            {Sel({ k: 'type', label: 'Job type', options: TYPES })}
            {Sel({ k: 'workMode', label: 'Work mode', options: MODES })}
            <Field label="Location"><input required value={f.location} onChange={set('location')} placeholder="City or 'Remote (India)'" /></Field>
            {Sel({ k: 'experienceLevel', label: 'Experience level', options: EXP })}
          </div>
          <Field label="Description" hint="Responsibilities, what the person will work on, perks"><textarea required rows="8" maxLength="6000" value={f.description} onChange={set('description')} /></Field>
        </section>
        <section className="card form-sec">
          <h3>Pay & requirements</h3>
          <div className="grid-3">
            <Field label="Min salary / stipend"><input type="number" min="0" value={f.salaryMin} onChange={set('salaryMin')} /></Field>
            <Field label="Max salary / stipend"><input type="number" min="0" value={f.salaryMax} onChange={set('salaryMax')} /></Field>
            <Field label="Note" hint="e.g. INR per month"><input value={f.salaryNote} onChange={set('salaryNote')} /></Field>
          </div>
          <Field label="Required skills" hint="Comma separated"><input value={f.skills} onChange={set('skills')} placeholder="React, Node.js, MongoDB" /></Field>
          <Field label="Eligibility"><textarea rows="3" maxLength="1000" value={f.eligibility} onChange={set('eligibility')} placeholder="Degree, year of study, other criteria" /></Field>
          <div className="grid-2">
            <Field label="Application deadline"><input type="date" min={toDateInput(new Date())} value={f.deadline} onChange={set('deadline')} /></Field>
            <label className="check"><input type="checkbox" checked={f.isPublished} onChange={(e) => setF({ ...f, isPublished: e.target.checked })} /> Publish immediately (visible to candidates)</label>
          </div>
        </section>
        <div className="row end gap"><Link to="/recruiter/jobs" className="btn btn-ghost">Cancel</Link><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Post job'}</button></div>
      </form>
    </div>
  );
}
