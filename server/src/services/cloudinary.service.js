import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Private resume storage on Cloudinary.
 *
 * - Every call happens on the backend; the API secret never reaches the client.
 * - Files are uploaded as RAW assets with the `authenticated` delivery type, so
 *   neither originals nor derivatives are publicly reachable.
 * - Asset ids are unpredictable random ids inside a per-user folder. Email
 *   addresses and original filenames are never used as the asset identifier.
 * - Download URLs are short-lived signed URLs that are used server-side by the
 *   download proxy and are never returned to, stored for, or logged to anyone.
 */

const RESUME_FOLDER = 'applytogether/resumes';
const DRAFT_ATTACHMENT_FOLDER = 'applytogether/draft-attachments';
const DOWNLOAD_TTL_SECONDS = 300; // ~5 minutes
const FETCH_TIMEOUT_MS = 15000;

export const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'application/rtf',
  'image/png',
  'image/jpeg',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
]);

export const DISALLOWED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'sh', 'js', 'mjs', 'vbs', 'html', 'htm', 'svg', 'php', 'jar', 'com', 'scr', 'msi', 'dll', 'bin'
]);

export const validateAttachmentFile = (filename, mimetype, size) => {
  if (!filename || typeof filename !== 'string') {
    throw new ApiError(400, 'Invalid attachment filename');
  }
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (DISALLOWED_EXTENSIONS.has(ext)) {
    throw new ApiError(400, `Files with extension .${ext} are not allowed for security reasons`);
  }
  if (!ALLOWED_ATTACHMENT_MIMES.has(mimetype)) {
    throw new ApiError(400, `File type "${mimetype}" is not supported. Please upload a PDF, Office document, image, or text file.`);
  }
  if (size > 4 * 1024 * 1024) {
    throw new ApiError(400, 'Attachment file size exceeds 4 MB limit (10 MB maximum exceeded)');
  }
};

const NOT_CONFIGURED_MESSAGE =
  'Resume storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on the server.';
const CREDENTIALS_REJECTED_MESSAGE =
  'Resume storage rejected the configured credentials. Resume downloads are unavailable until the Cloudinary credentials are fixed.';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

// The .env.example placeholders (and the common `placeholder` value) must not be
// treated as real credentials: the server has to boot and answer 503 instead.
const isPlaceholderValue = (value) => {
  const v = String(value || '').trim();
  if (!v) return true;
  const lower = v.toLowerCase();
  return lower === 'placeholder' || lower.startsWith('your_') || lower.startsWith('replace_with');
};

const isConfigured = () =>
  !isPlaceholderValue(env.CLOUDINARY_CLOUD_NAME) &&
  !isPlaceholderValue(env.CLOUDINARY_API_KEY) &&
  !isPlaceholderValue(env.CLOUDINARY_API_SECRET);

const assertConfigured = () => {
  if (!isConfigured()) throw new ApiError(503, NOT_CONFIGURED_MESSAGE);
};

/** Cloudinary auth failures become a clean 503 instead of leaking details. */
const storageError = (error, fallbackMessage) => {
  const httpCode = Number(error?.http_code);
  if (httpCode === 401 || httpCode === 403) {
    return new ApiError(503, CREDENTIALS_REJECTED_MESSAGE);
  }
  return new ApiError(502, fallbackMessage);
};

const uploadBuffer = (buffer, options) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      return resolve(result);
    });
    stream.end(buffer);
  });

export const cloudinaryService = {
  isConfigured,
  assertConfigured,

  /**
   * Upload one PDF as a raw, authenticated asset under
   * applytogether/resumes/<userId>/<random-id>. Returns only metadata - never
   * a delivery URL.
   */
  async uploadPdf({ userId, buffer }) {
    assertConfigured();

    const randomId = crypto.randomBytes(16).toString('hex');

    let result;
    try {
      result = await uploadBuffer(buffer, {
        folder: `${RESUME_FOLDER}/${userId}`,
        public_id: randomId,
        resource_type: 'raw',
        type: 'authenticated',
        format: 'pdf',
        overwrite: false,
        unique_filename: false,
        use_filename: false,
      });
    } catch (error) {
      throw storageError(error, 'The resume could not be uploaded to resume storage.');
    }

    if (!result?.public_id) {
      throw new ApiError(502, 'Resume storage did not return a usable asset id.');
    }

    return {
      publicId: result.public_id,
      assetId: result.asset_id || undefined,
      bytes: Number.isFinite(result.bytes) ? result.bytes : buffer.length,
      format: result.format || 'pdf',
      resourceType: 'raw',
      deliveryType: 'authenticated',
    };
  },

  /**
   * Short-lived signed download URL for an authenticated raw asset.
   * Computed locally (no network); `expires_at` makes it valid for ~5 minutes.
   * The URL must only ever be used server-side.
   */
  createSignedDownloadUrl({ publicId, format = 'pdf' }) {
    assertConfigured();

    // Raw assets keep the extension in their public id (the upload result is
    // e.g. `<id>.pdf`), so the id must be signed exactly as stored: stripping
    // the extension makes the download lookup 404.
    return cloudinary.utils.private_download_url(publicId, format, {
      resource_type: 'raw',
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + DOWNLOAD_TTL_SECONDS,
    });
  },

  /** Fetch a signed URL server-side. Used as the test seam for the download. */
  async fetchSignedUrl(url) {
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    } catch {
      throw new ApiError(504, 'Resume storage did not respond in time. Please try again.');
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ApiError(503, CREDENTIALS_REJECTED_MESSAGE);
      }
      if (response.status === 404) {
        throw new ApiError(404, 'The stored resume file could not be found.');
      }
      throw new ApiError(502, 'Resume storage could not provide the file. Please try again.');
    }

    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get('content-type') || 'application/pdf',
    };
  },

  /** Resolve a resume to its bytes through a short-lived signed URL. */
  async downloadPdf(resume) {
    const url = this.createSignedDownloadUrl({ publicId: resume.publicId, format: 'pdf' });
    return this.fetchSignedUrl(url);
  },

  /**
   * Upload a staged draft attachment under applytogether/draft-attachments/<userId>/<random-id>.
   * Returns only metadata - never a public URL.
   */
  async uploadDraftAttachment({ userId, buffer, filename, mimetype }) {
    assertConfigured();
    validateAttachmentFile(filename, mimetype, buffer.length);

    const ext = filename.split('.').pop()?.toLowerCase() || 'bin';
    const randomId = crypto.randomBytes(16).toString('hex');

    let result;
    try {
      result = await uploadBuffer(buffer, {
        folder: `${DRAFT_ATTACHMENT_FOLDER}/${userId}`,
        public_id: randomId,
        resource_type: 'raw',
        type: 'authenticated',
        format: ext,
        overwrite: false,
        unique_filename: false,
        use_filename: false,
      });
    } catch (error) {
      throw storageError(error, 'The draft attachment could not be uploaded.');
    }

    if (!result?.public_id) {
      throw new ApiError(502, 'Attachment storage did not return a usable asset id.');
    }

    return {
      publicId: result.public_id,
      bytes: Number.isFinite(result.bytes) ? result.bytes : buffer.length,
      format: result.format || ext,
      filename: filename.replace(/[\r\n]/g, '_'),
      mimetype,
    };
  },

  /**
   * Resolve a staged draft attachment to its bytes through a signed URL.
   */
  async downloadAttachment({ publicId, format, fallbackContentType = 'application/octet-stream' }) {
    const effectiveFormat = format || publicId.split('.').pop() || 'bin';
    const url = this.createSignedDownloadUrl({ publicId, format: effectiveFormat });
    const file = await this.fetchSignedUrl(url);
    return {
      buffer: file.buffer,
      contentType: file.contentType || fallbackContentType,
    };
  },

  /**
   * Delete the stored asset. An asset that is already gone counts as success
   * so deletion stays idempotent; anything else throws so the caller keeps the
   * database record and lets the user retry.
   */
  async deleteAsset(publicId) {
    assertConfigured();

    let result;
    try {
      result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'raw',
        type: 'authenticated',
      });
    } catch (error) {
      throw storageError(error, 'The stored file could not be deleted.');
    }

    const outcome = result?.result;
    if (outcome === 'ok' || outcome === 'not found') return { deleted: outcome === 'ok' };

    throw new ApiError(502, 'The stored file could not be deleted.');
  },
};

export default cloudinaryService;
