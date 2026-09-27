import path from 'node:path';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

/**
 * Multipart handling for resume uploads.
 *
 * - memory storage only: files live in RAM for the duration of the request and
 *   are never written to disk on this server.
 * - one PDF, at most 5 MB, in the single `resume` field.
 */

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const RESUME_FIELD_NAME = 'resume';

const storage = multer.memoryStorage();

// Extension and MIME type are checked here as a first gate; the real PDF
// signature is verified on the buffered bytes in the controller.
const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname || '').toLowerCase();

  if (extension !== '.pdf') {
    return cb(
      new ApiError(400, 'Only PDF files are supported.', [
        { path: RESUME_FIELD_NAME, message: 'File extension must be .pdf' },
      ])
    );
  }

  if (file.mimetype !== 'application/pdf') {
    return cb(
      new ApiError(400, 'Only PDF files are supported.', [
        { path: RESUME_FIELD_NAME, message: 'File type must be application/pdf' },
      ])
    );
  }

  return cb(null, true);
};

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_RESUME_BYTES,
    files: 1,
  },
  fileFilter,
});

/** Parse one multipart body and translate Multer errors into ApiErrors. */
export const uploadResumeFile = (req, res, next) => {
  uploader.single(RESUME_FIELD_NAME)(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(
          new ApiError(400, 'Resume file is too large. The maximum size is 5 MB.', [
            { path: RESUME_FIELD_NAME, message: 'File exceeds the 5 MB limit' },
          ])
        );
      }
      if (error.code === 'LIMIT_FILE_COUNT') {
        return next(
          new ApiError(400, 'Only one resume file can be uploaded at a time.', [
            { path: RESUME_FIELD_NAME, message: 'Upload a single PDF per request' },
          ])
        );
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new ApiError(400, `Upload the PDF using the "${RESUME_FIELD_NAME}" field.`, [
            { path: RESUME_FIELD_NAME, message: `Unexpected file field: ${error.field || 'unknown'}` },
          ])
        );
      }
      return next(
        new ApiError(400, error.message, [
          { path: RESUME_FIELD_NAME, message: error.code },
        ])
      );
    }

    // ApiError from the fileFilter (bad extension / MIME type) passes through.
    return next(error);
  });
};

export default uploadResumeFile;
