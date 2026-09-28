/**
 * Email Tracking Controller – Phase 9
 *
 * Handles public open-tracking pixel requests from email clients and image proxies.
 *
 * Privacy & Security guarantees:
 * - Completely unauthenticated: accessed by external email clients.
 * - Authenticated solely by the 256-bit unguessable opaque token, matched by SHA-256 hash.
 * - Atomic first-detection recording: never overwrites firstOpenDetectedAt.
 * - Strict zero-telemetry policy: NEVER logs or stores IP, geo-location, user-agent, or referrers.
 * - Constant-surface response: returns the exact same 1x1 transparent GIF on valid,
 *   invalid, expired, and disabled tokens without revealing submission existence.
 */
import ApplicationSubmission from '../models/ApplicationSubmission.js';
import { hashTrackingToken, TRANSPARENT_1X1_GIF } from '../utils/tracking.js';

/**
 * GET /api/email-tracking/:token
 * (or /api/email-tracking/:token.gif)
 */
export const trackEmailOpen = async (req, res) => {
  // Always prepare standard non-caching image/gif headers
  res.set({
    'Content-Type': 'image/gif',
    'Content-Length': String(TRANSPARENT_1X1_GIF.length),
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
    'Pragma': 'no-cache',
    'Expires': '0',
  });

  try {
    const rawParam = req.params.token;
    if (!rawParam || typeof rawParam !== 'string') {
      return res.status(200).end(TRANSPARENT_1X1_GIF);
    }

    // Strip optional .gif extension
    const token = rawParam.replace(/\.gif$/i, '').trim();

    // Must be a valid hex or base64url token of reasonable length (32-128 chars)
    if (!token || token.length < 32 || token.length > 128 || !/^[0-9a-zA-Z_-]+$/.test(token)) {
      return res.status(200).end(TRANSPARENT_1X1_GIF);
    }

    const tokenHash = hashTrackingToken(token);
    const now = new Date();

    // Atomic update: only updates if tracking is enabled, unexpired, and not yet detected
    await ApplicationSubmission.findOneAndUpdate(
      {
        trackingTokenHash: tokenHash,
        trackingEnabled: true,
        firstOpenDetectedAt: null,
        trackingExpiresAt: { $gt: now },
      },
      {
        $set: { firstOpenDetectedAt: now },
      }
    );

    return res.status(200).end(TRANSPARENT_1X1_GIF);
  } catch (error) {
    // Fail silently with the harmless pixel: never expose internal database errors or state
    return res.status(200).end(TRANSPARENT_1X1_GIF);
  }
};

export default {
  trackEmailOpen,
};
