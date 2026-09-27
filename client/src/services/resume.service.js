import api from './api.js';

const apiBase = () => api.defaults.baseURL || '/api';

export const resumeService = {
  list: () => api.get('/resumes').then((res) => res.data),

  upload: (file, label, onProgress) => {
    const formData = new FormData();
    formData.append('resume', file);
    if (label) formData.append('label', label);

    return api
      .post('/resumes', formData, {
        // Override the instance JSON default so axios passes the FormData
        // through untouched; the browser then adds the multipart boundary.
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (!onProgress) return;
          onProgress(
            event.total ? Math.min(100, Math.round((event.loaded * 100) / event.total)) : 0
          );
        },
      })
      .then((res) => res.data);
  },

  setDefault: (id) => api.patch(`/resumes/${id}/default`).then((res) => res.data),

  remove: (id) => api.delete(`/resumes/${id}`).then((res) => res.data),

  /**
   * Download endpoint on our own API. It verifies ownership, then streams an
   * authorized file to the browser, so this stays a plain same-site navigation
   * that carries the httpOnly session cookie - no signed URL ever reaches here.
   */
  downloadUrl: (id) => `${apiBase()}/resumes/${id}/download`,

  download: (id) => {
    const anchor = document.createElement('a');
    anchor.href = resumeService.downloadUrl(id);
    anchor.rel = 'noopener';
    anchor.setAttribute('download', '');
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  },
};

export default resumeService;
