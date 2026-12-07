import { useEffect, useRef, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, PageHead, Field, CompanyMark } from '../../components/common';

export default function CompanyProfile() {
  const { reload: reloadAuth } = useAuth();
  const { toast } = useUI();
  const { data, loading, error, reload } = useFetch('/companies/me');
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const file = useRef();

  useEffect(() => {
    if (!data) return;
    const c = data.company || {};
    setF({ name: c.name || '', description: c.description || '', website: c.website || '', industry: c.industry || '', location: c.location || '', recruiterName: c.recruiterName || '', recruiterPhone: c.recruiterPhone || '' });
  }, [data]);

  if (loading || !f) return error ? <div className="container section"><ErrorBox message={error} onRetry={reload} /></div> : <PageLoader />;
  const company = data.company;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) return setErr('Company name is required');
    setSaving(true);
    try { await api.put('/companies/me', f); toast.success('Company profile saved'); reload(); reloadAuth(); }
    catch (er) { setErr(errMsg(er)); }
    finally { setSaving(false); }
  };
  const uploadLogo = async (e) => {
    const img = e.target.files[0]; e.target.value = '';
    if (!img) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(img.type)) return toast.error('Logo must be PNG, JPG or WEBP');
    if (img.size > 1024 * 1024) return toast.error('Logo must be smaller than 1 MB');
    const fd = new FormData(); fd.append('logo', img);
    try { await api.post('/companies/me/logo', fd); toast.success('Logo updated'); reload(); } catch (er) { toast.error(errMsg(er)); }
  };

  return (
    <div className="container section narrow">
      <PageHead title="Company profile" sub={company?.isVerified ? 'Verified company ✓' : 'Not verified yet. An admin reviews new companies.'} />
      {err && <div className="alert alert-error" role="alert">{err}</div>}
      <div className="card row gap wrap center-v">
        <CompanyMark company={company} size={72} />
        <div><strong>Company logo</strong><p className="muted">PNG, JPG or WEBP, up to 1 MB.</p><button className="btn btn-sm btn-ghost" onClick={() => file.current.click()}>{company?.logo?.url ? 'Change logo' : 'Upload logo'}</button></div>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={uploadLogo} />
      </div>
      <form className="form" onSubmit={save}>
        <section className="card form-sec">
          <h3>Company details</h3>
          <Field label="Company name"><input required value={f.name} onChange={set('name')} /></Field>
          <Field label="Description"><textarea rows="5" maxLength="3000" value={f.description} onChange={set('description')} placeholder="What does your company do? What is it like to work there?" /></Field>
          <div className="grid-2">
            <Field label="Website"><input type="url" placeholder="https://" value={f.website} onChange={set('website')} /></Field>
            <Field label="Industry"><input value={f.industry} onChange={set('industry')} /></Field>
            <Field label="Location"><input value={f.location} onChange={set('location')} /></Field>
          </div>
        </section>
        <section className="card form-sec">
          <h3>Recruiter details</h3>
          <div className="grid-2">
            <Field label="Recruiter name"><input value={f.recruiterName} onChange={set('recruiterName')} /></Field>
            <Field label="Contact phone"><input value={f.recruiterPhone} onChange={set('recruiterPhone')} placeholder="+91 98765 43210" /></Field>
          </div>
        </section>
        <div className="row end"><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save company'}</button></div>
      </form>
    </div>
  );
}
