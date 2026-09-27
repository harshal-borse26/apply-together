/**
 * Gmail OAuth configuration helpers.
 *
 * Returns the configured Google OAuth2 client or throws an error if
 * the required environment variables are missing. Callers should catch
 * the error and return HTTP 503 so the rest of the application keeps running.
 */
import { google } from 'googleapis';

/**
 * The exact Gmail scopes this application requests.
 * IMPORTANT: Do NOT add mail.google.com, gmail.readonly or gmail.modify.
 * gmail.send is a sensitive scope; see README for OAuth verification notes.
 */
export const GMAIL_SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/gmail.send',
];

let _client = null;

/**
 * Returns a singleton OAuth2 client configured from environment variables.
 * Throws a descriptive Error when any required variable is absent so callers
 * can respond with 503 instead of crashing.
 */
export const getOAuthClient = () => {
  if (_client) return _client;

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  const missing = [];
  if (!clientId) missing.push('GOOGLE_CLIENT_ID');
  if (!clientSecret) missing.push('GOOGLE_CLIENT_SECRET');
  if (!redirectUri) missing.push('GOOGLE_REDIRECT_URI');

  if (missing.length > 0) {
    throw new Error(
      `Gmail OAuth is not configured. Missing environment variables: ${missing.join(', ')}`
    );
  }

  _client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  return _client;
};

/**
 * Creates a fresh (un-cached) OAuth2 client instance.
 * Use this when you need to set per-request credentials.
 */
export const createOAuthClient = () => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  const missing = [];
  if (!clientId) missing.push('GOOGLE_CLIENT_ID');
  if (!clientSecret) missing.push('GOOGLE_CLIENT_SECRET');
  if (!redirectUri) missing.push('GOOGLE_REDIRECT_URI');

  if (missing.length > 0) {
    throw new Error(
      `Gmail OAuth is not configured. Missing environment variables: ${missing.join(', ')}`
    );
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
};

/**
 * Returns true when all three required environment variables are set
 * AND the GOOGLE_TOKEN_ENCRYPTION_KEY passes the format check.
 */
export const isGmailConfigured = () => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;
    const encKey = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;

    return (
      Boolean(clientId && clientSecret && redirectUri) &&
      /^[0-9a-fA-F]{64}$/.test(encKey || '')
    );
  } catch {
    return false;
  }
};
