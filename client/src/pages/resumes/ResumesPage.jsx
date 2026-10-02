import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { resumeService } from '../../services/resume.service.js';
import { getApiErrorMessage } from '../../utils/apiError.js';

const MAX_BYTES = 4 * 1024 * 1024;

const formatBytes = (bytes) => {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (value) => (value ? new Date(value).toLocaleString() : '—');

const isPdfFile = (file) => /\.pdf$/i.test(file.name) || file.type === 'application/pdf';

/**
 * Phase 6 - Resume management for the signed-in student.
 *
 * Everything on this page is scoped to the session user by the API: the list
 * only ever contains their own resumes, and download / set-default / delete
 * re-verify ownership server side.
 */
const ResumesPage = () => {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [file, setFile] = useState(null);
  const [label, setLabel] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState(null);

  const fileInputRef = useRef(null);

  const fetchResumes = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await resumeService.list();
      setResumes(data?.data?.resumes || []);
    } catch (err) {
      setResumes([]);
      setLoadError(getApiErrorMessage(err, 'Unable to load your resumes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResumes();
  }, [fetchResumes]);

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0] || null;
    setError('');
    setNotice('');

    if (!selected) {
      setFile(null);
      return;
    }

    if (!isPdfFile(selected)) {
      setFile(null);
      setError('Only PDF files can be uploaded.');
      event.target.value = '';
      return;
    }

    if (selected.size > MAX_BYTES) {
      setFile(null);
      setError('That file is over 4 MB. Choose a smaller PDF.');
      event.target.value = '';
      return;
    }

    setFile(selected);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (uploading) return;

    if (!file) {
      setError('Choose a PDF to upload first.');
      return;
    }

    setUploading(true);
    setProgress(0);
    setError('');
    setNotice('');

    try {
      await resumeService.upload(file, label.trim(), setProgress);
      setNotice('Resume uploaded.');
      setFile(null);
      setLabel('');
      // The file input is uncontrolled: reset its native value too.
      if (fileInputRef.current) fileInputRef.current.value = '';
      // Refresh so the first upload visibly becomes the default.
      await fetchResumes();
    } catch (err) {
      // Keep the chosen file and label so the form survives the failure.
      setError(getApiErrorMessage(err, 'The upload failed. Please try again.'));
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleSetDefault = async (id) => {
    if (pendingId || uploading) return;
    setPendingId(id);
    setError('');
    setNotice('');

    try {
      await resumeService.setDefault(id);
      setResumes((current) => current.map((r) => ({ ...r, isDefault: r.id === id })));
      setNotice('Default resume updated.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update the default resume.'));
    } finally {
      setPendingId(null);
    }
  };

  const handleDownload = (id) => {
    if (pendingId || uploading) return;
    setError('');
    resumeService.download(id);
  };

  const handleDelete = async (resume) => {
    if (pendingId || uploading) return;

    const confirmed = window.confirm(
      `Delete "${resume.label}"? This removes the stored file and cannot be undone.`
    );
    if (!confirmed) return;

    setPendingId(resume.id);
    setError('');
    setNotice('');

    try {
      await resumeService.remove(resume.id);
      setNotice('Resume deleted.');
      // Refresh so a newly promoted default appears.
      await fetchResumes();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not delete the resume. Please try again.'));
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link className="crumbs__link" to="/home">Home</Link>
          <span className="crumbs__sep" aria-hidden="true">›</span>
          <span className="crumbs__current">Resumes</span>
        </nav>

        <div className="page-header">
          <div className="page-header__copy">
            <span className="dash-kicker">Resume vault</span>
            <div className="page-header__title">
              <h1 className="auth-title">Resume Management</h1>
            </div>
            <p className="auth-subtitle">
              Upload the PDF resumes you want to apply with. Your default resume is used first.
            </p>
          </div>
          <div className="page-header__actions">
            <Link className="btn-ghost" to="/my-applications">
              My Applications
            </Link>
            <Link className="btn-ghost" to="/home">
              Home
            </Link>
          </div>
        </div>

        {notice && (
          <div className="auth-success" role="status">
            {notice}
          </div>
        )}

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form className="resume-upload" onSubmit={handleUpload} noValidate>
          <div className="resume-upload__head">
            <h2 className="resume-upload__title">Upload a resume</h2>
            <p className="resume-upload__hint">PDF only · up to 4 MB · the first upload becomes your default</p>
          </div>

          <div className="resume-upload__row">
            <div className="resume-upload__field resume-upload__field--file">
              <label className="filter-label" htmlFor="resume-file">
                Resume PDF
              </label>
              <div className="file-picker">
                <input
                  ref={fileInputRef}
                  id="resume-file"
                  name="resume"
                  className="file-picker__input"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  disabled={uploading}
                />
                <label className="file-picker__button" htmlFor="resume-file">
                  Choose PDF
                </label>
                <span className="file-picker__name">
                  {file ? `${file.name} · ${formatBytes(file.size)}` : 'No file chosen'}
                </span>
              </div>
            </div>

            <div className="resume-upload__field resume-upload__field--label">
              <label className="filter-label" htmlFor="resume-label">
                Label (optional)
              </label>
              <input
                id="resume-label"
                name="label"
                className="auth-input"
                type="text"
                maxLength={80}
                placeholder="e.g. Software engineering resume"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                disabled={uploading}
              />
            </div>

            <div className="resume-upload__field resume-upload__field--action">
              <span className="filter-label" aria-hidden="true">&nbsp;</span>
              <button className="auth-submit" type="submit" disabled={uploading || !file}>
                {uploading ? `Uploading… ${progress}%` : 'Upload resume'}
              </button>
            </div>
          </div>

          {uploading && (
            <div
              className="resume-upload__progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Upload progress"
            >
              <div className="resume-upload__bar" style={{ width: `${progress}%` }} />
              <span className="resume-upload__percent">{progress}%</span>
            </div>
          )}
        </form>

        {loading && (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Loading your resumes…</p>
          </div>
        )}

        {!loading && loadError && (
          <div className="auth-error" role="alert">
            {loadError}
            <button type="button" className="btn-ghost btn-sm" onClick={fetchResumes}>
              Try again
            </button>
          </div>
        )}

        {!loading && !loadError && resumes.length === 0 && (
          <div className="empty-state">
            <div className="empty-state__icon" aria-hidden="true">
              📄
            </div>
            <h3>No resumes yet</h3>
            <p>Upload a PDF above. Your first resume automatically becomes your default.</p>
          </div>
        )}

        {!loading && !loadError && resumes.length > 0 && (
          <section className="dash-panel resume-panel">
            <div className="panel-head">
              <div className="panel-head__copy">
                <h2 className="section-title">
                  Your resumes
                  <span className="section-title__count">{resumes.length}</span>
                </h2>
                <p className="panel-head__sub">
                  Stored securely — your default resume is applied first when you apply.
                </p>
              </div>
            </div>

            <ul className="resume-list">
              {resumes.map((resume) => (
                <li className="resume-item" key={resume.id}>
                  <div className="resume-item__body">
                    <span className="resume-item__mono" aria-hidden="true">📄</span>
                    <div className="resume-item__info">
                      <div className="resume-item__title-row">
                        <span className="resume-item__label">{resume.label}</span>
                        {resume.isDefault && (
                          <span className="resume-badge resume-badge--default">Default</span>
                        )}
                      </div>
                      <span className="resume-item__file">{resume.originalFilename}</span>
                      <div className="resume-item__meta">
                        <span className="resume-item__chip">
                          📅 Uploaded {formatDate(resume.createdAt)}
                        </span>
                        <span className="resume-item__chip">{formatBytes(resume.bytes)}</span>
                        <span className="resume-item__chip">PDF</span>
                      </div>
                    </div>
                  </div>

                  <div className="resume-item__actions">
                    {!resume.isDefault && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => handleSetDefault(resume.id)}
                        disabled={Boolean(pendingId) || uploading}
                      >
                        {pendingId === resume.id ? 'Updating…' : 'Set as default'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => handleDownload(resume.id)}
                      disabled={Boolean(pendingId) || uploading}
                    >
                      Download
                    </button>
                    <button
                      type="button"
                      className="btn-remove"
                      onClick={() => handleDelete(resume)}
                      disabled={Boolean(pendingId) || uploading}
                    >
                      {pendingId === resume.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};

export default ResumesPage;
