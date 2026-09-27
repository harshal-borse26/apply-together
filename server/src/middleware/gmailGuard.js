/**
 * Gmail feature guard middleware.
 *
 * Returns HTTP 503 when Gmail OAuth or the encryption key is not configured,
 * so the rest of the application keeps running in environments where the
 * Google credentials have not been set up yet.
 */
import { isGmailConfigured } from '../config/google.js';
import { ApiError } from '../utils/ApiError.js';

export const requireGmailConfig = (_req, _res, next) => {
  if (!isGmailConfigured()) {
    return next(
      new ApiError(
        503,
        'Gmail integration is not configured. ' +
          'Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI and ' +
          'GOOGLE_TOKEN_ENCRYPTION_KEY in your server environment.'
      )
    );
  }
  return next();
};

export default requireGmailConfig;
