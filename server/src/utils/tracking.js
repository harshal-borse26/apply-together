/**
 * Tracking Utilities – Phase 9
 *
 * Provides cryptographic token generation, SHA-256 hashing,
 * public HTTPS URL validation, and tracking pixel HTML construction.
 *
 * Security & Privacy constraints:
 * - High-entropy unguessable tokens (256-bit).
 * - Raw tokens are NEVER stored in the database or logged.
 * - Only SHA-256 token hashes are persisted.
 * - Localhost and non-HTTPS URLs are disallowed for public tracking.
 */
import crypto from 'crypto';

export const DEFAULT_TRACKING_EXPIRY_DAYS = 180;

/**
 * Standard minimal transparent 1x1 GIF (43 bytes).
 */
export const TRANSPARENT_1X1_GIF = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

/**
 * Generate a cryptographically random, unguessable 256-bit tracking token (64 hex chars).
 * @returns {string}
 */
export const generateTrackingToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Compute the SHA-256 hex digest of a raw tracking token.
 * Only this hash is stored in MongoDB.
 *
 * @param {string} token
 * @returns {string} 64-character hex hash
 */
export const hashTrackingToken = (token) => {
  if (!token || typeof token !== 'string') return '';
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
};

/**
 * Check whether a URL is a valid public HTTPS URL suitable for external email open tracking.
 *
 * Disallows:
 * - Non-HTTPS schemes
 * - Localhost, loopback (127.0.0.1, ::1)
 *
 * @param {string} urlStr
 * @returns {boolean}
 */
export const isValidPublicHttpsUrl = (urlStr) => {
  if (!urlStr || typeof urlStr !== 'string') return false;

  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:') {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();
    const isLocal =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local');

    // In unit / integration test environments, allow https:// mock URLs or test configurations.
    // In production or development, strictly forbid localhost.
    if (isLocal && process.env.NODE_ENV !== 'test') {
      return false;
    }

    return true;
  } catch {
    return false;
  }
};

/**
 * Normalize a PUBLIC_APP_URL-style configuration value.
 * Supports comma-separated entries (first wins), trims whitespace and
 * removes trailing slashes so pixel URLs join cleanly.
 *
 * @param {string} rawValue
 * @returns {string}
 */
export const resolvePublicAppUrl = (rawValue) => {
  if (!rawValue || typeof rawValue !== 'string') return '';
  const [first] = rawValue.split(',');
  return first.trim().replace(/\/+$/, '');
};

/**
 * Resolve the absolute base URL used to build tracking pixel URLs.
 *
 * Resolution order:
 *   1. PUBLIC_APP_URL (normalized) – must pass isValidPublicHttpsUrl.
 *   2. Only when NODE_ENV === 'production': CLIENT_URL, and only if it is
 *      itself a valid public HTTPS URL (double-gated safety net so local
 *      development never silently points tracking at localhost).
 *
 * @param {Object} options
 * @param {string} options.publicAppUrl Raw PUBLIC_APP_URL config value.
 * @param {string} options.clientUrl Raw CLIENT_URL config value.
 * @param {string} options.nodeEnv Current NODE_ENV.
 * @returns {string} Normalized HTTPS base URL, or '' when not configured.
 */
export const resolveTrackingBaseUrl = ({
  publicAppUrl,
  clientUrl,
  nodeEnv = process.env.NODE_ENV,
} = {}) => {
  const normalizedPublic = resolvePublicAppUrl(publicAppUrl);
  if (isValidPublicHttpsUrl(normalizedPublic)) {
    return normalizedPublic;
  }

  if (nodeEnv === 'production') {
    const fallback = resolvePublicAppUrl(clientUrl);
    if (isValidPublicHttpsUrl(fallback)) {
      return fallback;
    }
  }

  return '';
};

/**
 * Builds the HTML image tag for the 1x1 transparent tracking pixel.
 *
 * @param {string} token Raw tracking token
 * @param {string} baseUrl Public HTTPS application URL
 * @returns {string} HTML image tag
 */
export const buildTrackingPixelHtml = (token, baseUrl) => {
  const cleanBase = String(baseUrl).trim().replace(/\/$/, '');
  const pixelUrl = `${cleanBase}/api/email-tracking/${token}.gif`;
  return `<img src="${pixelUrl}" width="1" height="1" alt="" style="display:none;width:1px;height:1px;border:0;" />`;
};
