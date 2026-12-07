import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useUI } from '../../context/UIContext';
import { useFetch, PageLoader, ErrorBox, PageHead, fmtDate } from '../../components/common';

export default function Resume() {
  const { toast, confirm } = useUI();
  const { data, loading, error, reload } = useFetch('/candidates/me/profile');
  const [busy, setBusy] = useState(false);
  const input = useRef();

  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><ErrorBox message={error} onRetry={reload} /></div>;
  const resume = data.profile.resume;

  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return toast.error('Only PDF files are allowed');
    if (file.size > 2 * 1024 * 1024) return toast.error('File is too large. Maximum size is 2 MB');
    const fd = new FormData();
    fd.append('resume', file);
    setBusy(true);
    try { await api.post('/candidates/me/resume', fd); toast.success('Resume uploaded'); reload(); }
    catch (er) { toast.error(errMsg(er)); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete resume?', message: 'You will not be able to apply to jobs until you upload a new one.', confirmText: 'Delete' }))) return;
    try { await api.delete('/candidates/me/resume'); toast.success('Resume deleted'); reload(); } catch (er) { toast.error(errMsg(er)); }
  };

  return (
    <div className="container section narrow">
      <PageHead title="Resume" sub="One PDF, up to 2 MB. It is attached automatically when you apply." />
      <div className="card">
        {resume?.url ? (
          <div className="row between wrap gap">
            <div><strong>{resume.originalName || 'resume.pdf'}</strong><p className="muted">Uploaded {fmtDate(resume.uploadedAt)}</p></div>
            <div className="row gap wrap">
              <a className="btn btn-ghost" href={resume.url} target="_blank" rel="noreferrer">View</a>
              <button className="btn btn-primary" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Uploading…' : 'Replace'}</button>
              <button className="btn btn-danger" onClick={remove}>Delete</button>
            </div>
          </div>
        ) : (
          <div className="dropzone">
            <h3>No resume uploaded</h3>
            <p className="muted">Choose a PDF file (max 2 MB).</p>
            <button className="btn btn-primary" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Uploading…' : 'Choose PDF'}</button>
          </div>
        )}
        <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={upload} />
      </div>
      <p className="muted">Next: <Link className="link" to="/jobs">find a job to apply for →</Link></p>
    </div>
  );
}
