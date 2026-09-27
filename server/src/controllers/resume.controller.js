import Resume from '../models/Resume.js';
import { cloudinaryService } from '../services/cloudinary.service.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';

const NOT_FOUND = 'Resume not found';
const PDF_SIGNATURE = Buffer.from('%PDF-', 'ascii');
const DEFAULT_PROMOTE_ATTEMPTS = 3;

/** Strip path parts, control characters and Windows-illegal characters. */
const sanitizeFilename = (value) => {
  const base = String(value || '')
    .split(/[\\/]/)
    .pop()
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
    .trim();

  if (!base) return 'resume.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
};

/** Collapse control characters and whitespace, cap at 80 characters. */
const sanitizeLabel = (value) =>
  String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim();

/** Real PDF check on the bytes - filename and MIME type alone are not trusted. */
const isPdfBuffer = (buffer) =>
  Buffer.isBuffer(buffer) && buffer.length >= 5 && buffer.subarray(0, 1024).indexOf(PDF_SIGNATURE) !== -1;

const refId = (value) => {
  if (!value) return null;
  if (typeof value === 'object') return String(value._id ?? '');
  return String(value);
};

/**
 * Safe metadata only: no publicId, assetId, signed URL or credential is ever
 * part of an API response.
 */
const serializeResume = (resume) => {
  const obj = resume?.toObject ? resume.toObject() : { ...resume };

  return {
    id: String(obj._id ?? obj.id ?? ''),
    userId: refId(obj.userId),
    label: obj.label,
    originalFilename: obj.originalFilename,
    format: obj.format,
    bytes: obj.bytes,
    isDefault: Boolean(obj.isDefault),
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
};

const findOwnResume = async (userId, id) => {
  const resume = await Resume.findOne({ _id: id, userId });
  if (!resume) throw new ApiError(404, NOT_FOUND);
  return resume;
};

/**
 * Make `resumeId` the single default for this user. The partial unique index
 * on { userId } where isDefault is true is the hard guarantee; the retry loop
 * absorbs concurrent set-default requests that collide on that index.
 */
const promoteToDefault = async (userId, resumeId) => {
  for (let attempt = 0; attempt < DEFAULT_PROMOTE_ATTEMPTS; attempt += 1) {
    try {
      await Resume.updateMany(
        { userId, isDefault: true, _id: { $ne: resumeId } },
        { $set: { isDefault: false } }
      );
      await Resume.updateOne({ _id: resumeId, userId }, { $set: { isDefault: true } });
      return;
    } catch (error) {
      if (error?.code !== 11000) throw error;
      // Another request claimed the default between the two writes - retry.
    }
  }

  throw new ApiError(409, 'Could not update your default resume. Please try again.', [
    { path: 'resume', message: 'Default resume changed concurrently' },
  ]);
};

/** Best-effort Cloudinary cleanup when the database write failed. */
const cleanupUploadedAsset = async (publicId, originalError) => {
  try {
    await cloudinaryService.deleteAsset(publicId);
  } catch (cleanupError) {
    // Never mask the original failure; log without any url or credential.
    console.warn(
      `[Resume] storage cleanup failed after DB error (${originalError?.name || 'Error'}):`,
      cleanupError?.message || 'unknown'
    );
  }
};

const contentDisposition = (filename) => {
  const safe = String(filename || 'resume.pdf').replace(/["\\]/g, '');
  const ascii = safe.replace(/[^\u0020-\u007e]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
};

export const createResume = async (req, res, next) => {
  try {
    // Ownership always comes from the session, never from the request body.
    const userId = req.user._id;

    if (!req.file || !req.file.buffer?.length) {
      throw new ApiError(400, 'Resume file is required. Upload a PDF in the "resume" field.', [
        { path: 'resume', message: 'A PDF file is required' },
      ]);
    }

    if (!isPdfBuffer(req.file.buffer)) {
      throw new ApiError(400, 'The uploaded file is not a valid PDF.', [
        { path: 'resume', message: 'File content does not start with a PDF signature' },
      ]);
    }

    cloudinaryService.assertConfigured();

    const filename = sanitizeFilename(req.file.originalname);
    const label = sanitizeLabel(req.body?.label) || filename;

    // The first resume of a user automatically becomes the default.
    const hasDefault = Boolean(await Resume.exists({ userId, isDefault: true }));

    const uploaded = await cloudinaryService.uploadPdf({ userId, buffer: req.file.buffer });

    const metadata = {
      userId,
      label,
      originalFilename: filename,
      publicId: uploaded.publicId,
      assetId: uploaded.assetId,
      resourceType: 'raw',
      deliveryType: 'authenticated',
      format: 'pdf',
      bytes: uploaded.bytes,
    };

    let resume;
    try {
      resume = await Resume.create({ ...metadata, isDefault: !hasDefault });
    } catch (error) {
      if (error?.code !== 11000) {
        await cleanupUploadedAsset(uploaded.publicId, error);
        throw error;
      }
      // Lost the race to be the very first default - keep the upload as a
      // non-default resume instead of failing the request.
      try {
        resume = await Resume.create({ ...metadata, isDefault: false });
      } catch (retryError) {
        await cleanupUploadedAsset(uploaded.publicId, retryError);
        throw retryError;
      }
    }

    return sendSuccess(res, {
      status: 201,
      message: 'Resume uploaded successfully',
      data: { resume: serializeResume(resume) },
    });
  } catch (error) {
    return next(error);
  }
};

export const listResumes = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const resumes = await Resume.find({ userId }).sort({ createdAt: -1 });

    return sendSuccess(res, {
      message: 'Resumes fetched',
      data: { resumes: resumes.map(serializeResume) },
    });
  } catch (error) {
    return next(error);
  }
};

export const setDefaultResume = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const resume = await findOwnResume(userId, req.params.id);
    await promoteToDefault(userId, resume._id);

    const updated = await Resume.findOne({ _id: resume._id, userId });

    return sendSuccess(res, {
      message: 'Default resume updated',
      data: { resume: serializeResume(updated) },
    });
  } catch (error) {
    return next(error);
  }
};

export const downloadResume = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Ownership is verified BEFORE any download URL is generated.
    const resume = await findOwnResume(userId, req.params.id);

    const file = await cloudinaryService.downloadPdf(resume);

    res.status(200);
    res.setHeader('Content-Type', file.contentType || 'application/pdf');
    res.setHeader('Content-Length', String(file.buffer.length));
    res.setHeader('Content-Disposition', contentDisposition(resume.originalFilename));
    res.setHeader('Cache-Control', 'private, no-store');
    return res.end(file.buffer);
  } catch (error) {
    return next(error);
  }
};

export const deleteResume = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const resume = await findOwnResume(userId, req.params.id);

    // Storage first: if this fails the database record stays, so the user can
    // retry without losing track of the resume.
    try {
      await cloudinaryService.deleteAsset(resume.publicId);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(502, 'The stored file could not be deleted. Please try again.', [
        { path: 'resume', message: 'Storage deletion failed' },
      ]);
    }

    await Resume.deleteOne({ _id: resume._id, userId });

    if (resume.isDefault) {
      const remaining = await Resume.findOne({ userId }).sort({ createdAt: -1 });
      if (remaining) {
        try {
          await promoteToDefault(userId, remaining._id);
        } catch (error) {
          // The delete itself succeeded; a default race here is non-fatal.
          if (!(error instanceof ApiError && error.statusCode === 409)) throw error;
          console.warn('[Resume] could not reassign default after delete:', error.message);
        }
      }
    }

    return sendSuccess(res, {
      message: 'Resume deleted successfully',
      data: {},
    });
  } catch (error) {
    return next(error);
  }
};
