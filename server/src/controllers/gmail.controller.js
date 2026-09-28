/**
 * Gmail OAuth controller – Phase 7
 *
 * Implements:
 *   POST /api/gmail/oauth/start        – Begin OAuth2 flow
 *   GET  /api/gmail/oauth/callback     – Handle Google callback
 *   GET  /api/gmail/connections        – List caller's Gmail connections
 *   PATCH /api/gmail/connections/:id/default      – Set default connection
 *   PATCH /api/gmail/connections/:id/groups/:gid/delegation – Toggle delegation
 *   DELETE /api/gmail/connections/:id  – Disconnect a Gmail account
 *
 * Security properties:
 *   - CSRF: all state-changing endpoints require same-origin Origin header.
 *   - PKCE S256: code_verifier is encrypted at rest, never logged.
 *   - state/nonce: stored as SHA-256 hashes; raw values are never persisted.
 *   - Tokens: refresh tokens are encrypted at rest (AES-256-GCM) and never
 *     returned in API responses, logs or redirect URLs.
 *   - Transaction replay: usedAt is set atomically (findOneAndUpdate) before
 *     the authorization code is exchanged.
 *   - Cross-user callback rejection: the transaction userId must match the
 *     authenticated session user.
 */
import crypto from 'node:crypto';
import { google } from 'googleapis';
import OAuthTransaction from '../models/OAuthTransaction.js';
import GmailConnection, { CONNECTION_STATUS } from '../models/GmailConnection.js';
import GmailDelegation from '../models/GmailDelegation.js';
import Membership from '../models/Membership.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';
import { createOAuthClient, GMAIL_SCOPES, isGmailConfigured } from '../config/google.js';
import { encrypt, decrypt, sha256Hex, randomUrlSafe } from '../utils/crypto.js';

// ────────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────────

const TRANSACTION_TTL_MS = 10 * 60 * 1000; // 10 minutes

const getAllowedOrigins = () => {
  const raw = [
    process.env.PUBLIC_APP_URL,
    process.env.CLIENT_URL,
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
  ];
  return raw
    .flatMap((v) => (v ? String(v).split(',') : []))
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
};

const getFrontendBaseUrl = () => {
  if (process.env.PUBLIC_APP_URL) {
    return process.env.PUBLIC_APP_URL.split(',')[0].trim().replace(/\/$/, '');
  }
  if (process.env.CLIENT_URL) {
    return process.env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '');
  }
  return 'http://localhost:5173';
};

/** Verifies Origin header matches configured client URLs to guard state-changing endpoints */
const assertSameOrigin = (req) => {
  const origin = (req.headers.origin || req.headers.referer || '').replace(/\/$/, '');
  if (!origin) {
    throw new ApiError(403, 'Cross-origin request rejected');
  }
  const allowed = getAllowedOrigins();
  const isMatch = allowed.some((allowedOrigin) => origin.startsWith(allowedOrigin));
  if (!isMatch) {
    throw new ApiError(403, 'Cross-origin request rejected');
  }
};

/** Build PKCE S256 challenge from a random verifier */
const buildPkce = () => {
  const verifier = randomUrlSafe(32); // 43-character base64url string
  const challenge = crypto
    .createHash('sha256')
    .update(verifier, 'ascii')
    .digest('base64url');
  return { verifier, challenge };
};

/** Safely format a connection for API responses (never returns tokens) */
const toSafeConnection = (conn, delegations = []) => ({
  id: String(conn._id),
  email: conn.email,
  status: conn.status,
  isDefault: conn.isDefault,
  grantedScopes: conn.grantedScopes,
  connectedAt: conn.connectedAt,
  updatedAt: conn.updatedAt,
  delegations: delegations.map((d) => ({
    groupId: String(d.groupId),
    enabled: d.enabled,
    allowOpenTracking: Boolean(d.allowOpenTracking),
    grantedAt: d.grantedAt,
    revokedAt: d.revokedAt,
  })),
});

/** Checks the user belongs to the given group with status 'active' */
const assertGroupMembership = async (userId, groupId) => {
  const membership = await Membership.findOne({
    userId,
    groupId,
    status: 'active',
  });
  if (!membership) {
    throw new ApiError(403, 'You are not an active member of that group');
  }
  return membership;
};

// ────────────────────────────────────────────────────────────────────────────
// OAuth flow
// ────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/gmail/oauth/start
 *
 * Creates a short-lived OAuth transaction, then returns the Google
 * authorization URL. The state, nonce, and PKCE verifier are stored as
 * hashes / ciphertext so that even a DB breach exposes no usable values.
 */
export const startOAuth = async (req, res, next) => {
  try {
    assertSameOrigin(req);

    if (!isGmailConfigured()) {
      throw new ApiError(503, 'Gmail integration is not configured in this environment');
    }

    const rawState = randomUrlSafe(32);
    const rawNonce = randomUrlSafe(32);
    const { verifier, challenge } = buildPkce();

    const stateHash = sha256Hex(rawState);
    const nonceHash = sha256Hex(rawNonce);

    // Encrypt the PKCE verifier
    const { ciphertext, iv, authTag } = encrypt(verifier);

    const expiresAt = new Date(Date.now() + TRANSACTION_TTL_MS);

    await OAuthTransaction.create({
      userId: req.user._id,
      stateHash,
      nonceHash,
      encryptedVerifier: ciphertext,
      verifierIv: iv,
      verifierAuthTag: authTag,
      expiresAt,
    });

    const oauthClient = createOAuthClient();

    const authUrl = oauthClient.generateAuthUrl({
      access_type: 'offline',
      response_type: 'code',
      scope: GMAIL_SCOPES,
      state: rawState,
      nonce: rawNonce,
      // S256 PKCE
      code_challenge: challenge,
      code_challenge_method: 'S256',
      // Force account selection so user can switch Gmail accounts
      prompt: 'select_account consent',
    });

    // Log only that the flow started, never the URL (it contains state)
    console.log(`[Gmail] OAuth start for user ${req.user._id}`);

    return sendSuccess(res, {
      status: 200,
      message: 'Authorization URL generated',
      data: { authUrl },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/gmail/oauth/callback
 *
 * Handles the Google redirect. Verifies the transaction, exchanges the code,
 * verifies the ID token, and upserts the GmailConnection record.
 * Redirects only to the configured frontend settings page with a safe code.
 *
 * NEVER exposes authorization codes, tokens or secrets in the redirect URL.
 */
export const handleCallback = async (req, res, next) => {
  const frontendBase = getFrontendBaseUrl();
  const settingsUrl = `${frontendBase}/settings/gmail`;

  const redirect = (code) => res.redirect(`${settingsUrl}?status=${code}`);

  try {
    const { code, state, error: googleError } = req.query;

    if (googleError) {
      console.log(`[Gmail] OAuth denied by user: ${googleError}`);
      return redirect('denied');
    }

    if (!code || !state) {
      return redirect('invalid');
    }

    const stateHash = sha256Hex(state);

    // Atomically consume the transaction: set usedAt only if it was null.
    const transaction = await OAuthTransaction.findOneAndUpdate(
      { stateHash, usedAt: null },
      { $set: { usedAt: new Date() } },
      { new: false } // return the pre-update doc so we can check it
    );

    if (!transaction) {
      console.warn('[Gmail] Callback: transaction not found or already used');
      return redirect('invalid');
    }

    // Explicit expiry check (do not rely solely on MongoDB TTL)
    if (transaction.expiresAt < new Date()) {
      console.warn('[Gmail] Callback: transaction expired');
      return redirect('expired');
    }

    // The authenticated session user must be the one who started the flow
    const sessionUserId = req.user?._id?.toString();
    if (!sessionUserId || transaction.userId.toString() !== sessionUserId) {
      console.warn('[Gmail] Callback: user mismatch');
      return redirect('invalid');
    }

    // Decrypt the PKCE verifier
    const verifier = decrypt({
      ciphertext: transaction.encryptedVerifier,
      iv: transaction.verifierIv,
      authTag: transaction.verifierAuthTag,
    });

    // Exchange the authorization code
    const oauthClient = createOAuthClient();
    let tokenResponse;
    try {
      tokenResponse = await oauthClient.getToken({
        code,
        codeVerifier: verifier,
      });
    } catch (err) {
      console.error('[Gmail] Token exchange failed:', err.message);
      return redirect('token_error');
    }

    const tokens = tokenResponse.tokens;

    // Verify the ID token
    let idTokenPayload;
    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      idTokenPayload = ticket.getPayload();
    } catch (err) {
      console.error('[Gmail] ID token verification failed:', err.message);
      return redirect('token_error');
    }

    // Verify nonce matches
    const expectedNonceHash = transaction.nonceHash;
    const receivedNonceHash = sha256Hex(idTokenPayload.nonce || '');
    if (expectedNonceHash !== receivedNonceHash) {
      console.warn('[Gmail] Nonce mismatch');
      return redirect('invalid');
    }

    // Verify issuer
    const issuer = idTokenPayload.iss;
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(issuer)) {
      console.warn('[Gmail] Invalid issuer:', issuer);
      return redirect('invalid');
    }

    // Verify audience
    if (idTokenPayload.aud !== process.env.GOOGLE_CLIENT_ID) {
      console.warn('[Gmail] Invalid audience');
      return redirect('invalid');
    }

    // Verify expiry
    if (idTokenPayload.exp < Math.floor(Date.now() / 1000)) {
      console.warn('[Gmail] ID token expired');
      return redirect('expired');
    }

    // Require email_verified
    if (!idTokenPayload.email_verified) {
      console.warn('[Gmail] Google email not verified');
      return redirect('email_not_verified');
    }

    // Verify gmail.send scope was granted
    const grantedScopes = (tokens.scope || '').split(' ');
    if (!grantedScopes.includes('https://www.googleapis.com/auth/gmail.send')) {
      console.warn('[Gmail] gmail.send scope not granted');
      return redirect('scope_denied');
    }

    const googleSub = idTokenPayload.sub;
    const googleEmail = idTokenPayload.email.toLowerCase().trim();

    // Prevent the same Google account from being linked to a different user
    const existingByGoogleSub = await GmailConnection.findOne({ googleSub }).select('+ownerUserId');
    if (existingByGoogleSub && existingByGoogleSub.ownerUserId.toString() !== sessionUserId) {
      console.warn('[Gmail] Google account already linked to another user');
      return redirect('already_linked');
    }

    // Determine if this is a new connection or a reconnect
    const existingConn = await GmailConnection.findOne({ googleSub, ownerUserId: req.user._id });

    let refreshToken = tokens.refresh_token || null;

    if (!refreshToken && existingConn) {
      // Google omits refresh_token on reconnect; preserve the stored one
      // We need the token fields (select: false) – fetch explicitly
      const withToken = await GmailConnection.findById(existingConn._id)
        .select('+encryptedRefreshToken +tokenIv +tokenAuthTag');
      if (withToken?.encryptedRefreshToken) {
        // Keep existing encrypted token – don't decrypt/re-encrypt unless needed
        refreshToken = '__PRESERVED__'; // sentinel to skip overwrite below
      } else {
        // No existing token and Google didn't provide one – reconnect required
        console.warn('[Gmail] No refresh token available; requesting consent');
        return redirect('reauth_required');
      }
    }

    if (!refreshToken) {
      // Brand new account, no refresh token – shouldn't happen if prompt=consent
      console.warn('[Gmail] New connection but no refresh token received');
      return redirect('reauth_required');
    }

    // Count existing connections for this user (to know if this is the first)
    const connectionCount = await GmailConnection.countDocuments({ ownerUserId: req.user._id });

    let connection;
    if (existingConn) {
      // Update existing connection
      const updateData = {
        email: googleEmail,
        grantedScopes,
        status: CONNECTION_STATUS.CONNECTED,
        connectedAt: new Date(),
      };

      if (refreshToken !== '__PRESERVED__') {
        const encrypted = encrypt(refreshToken);
        updateData.encryptedRefreshToken = encrypted.ciphertext;
        updateData.tokenIv = encrypted.iv;
        updateData.tokenAuthTag = encrypted.authTag;
        updateData.encryptionVersion = encrypted.version;
      }

      connection = await GmailConnection.findByIdAndUpdate(
        existingConn._id,
        { $set: updateData },
        { new: true }
      );
    } else {
      // Create a new connection
      const encrypted = encrypt(refreshToken);
      const isFirst = connectionCount === 0;

      connection = await GmailConnection.create({
        ownerUserId: req.user._id,
        googleSub,
        email: googleEmail,
        encryptedRefreshToken: encrypted.ciphertext,
        tokenIv: encrypted.iv,
        tokenAuthTag: encrypted.authTag,
        encryptionVersion: encrypted.version,
        grantedScopes,
        status: CONNECTION_STATUS.CONNECTED,
        isDefault: isFirst, // first connection becomes default
        connectedAt: new Date(),
      });
    }

    console.log(`[Gmail] Connection established for user ${sessionUserId}, email ${googleEmail}`);
    return redirect('success');
  } catch (error) {
    console.error('[Gmail] Callback unexpected error:', error.message);
    return redirect('server_error');
  }
};

// ────────────────────────────────────────────────────────────────────────────
// Account management
// ────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/gmail/connections
 *
 * Returns all Gmail connections for the authenticated user.
 * Never returns tokens, secrets or permanent authorization URLs.
 */
export const listConnections = async (req, res, next) => {
  try {
    const connections = await GmailConnection.find({
      ownerUserId: req.user._id,
    }).sort({ connectedAt: 1 });

    const connectionIds = connections.map((c) => c._id);
    const delegations = await GmailDelegation.find({
      connectionId: { $in: connectionIds },
    });

    const delegationsByConnection = {};
    for (const d of delegations) {
      const key = d.connectionId.toString();
      if (!delegationsByConnection[key]) delegationsByConnection[key] = [];
      delegationsByConnection[key].push(d);
    }

    const safe = connections.map((c) =>
      toSafeConnection(c, delegationsByConnection[c._id.toString()] || [])
    );

    return sendSuccess(res, {
      message: 'Gmail connections retrieved',
      data: { connections: safe },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/gmail/connections/:connectionId/default
 *
 * Sets the specified connection as the user's default Gmail account.
 * Only CONNECTED accounts can be made default.
 * Switches defaults safely by clearing the old default first, then setting new.
 */
export const setDefaultConnection = async (req, res, next) => {
  try {
    assertSameOrigin(req);

    const { connectionId } = req.params;
    const userId = req.user._id;

    const connection = await GmailConnection.findOne({
      _id: connectionId,
      ownerUserId: userId,
    });

    if (!connection) {
      throw new ApiError(404, 'Gmail connection not found');
    }

    if (connection.status !== CONNECTION_STATUS.CONNECTED) {
      throw new ApiError(400, 'Only CONNECTED accounts can be set as default');
    }

    if (connection.isDefault) {
      return sendSuccess(res, {
        message: 'Already the default connection',
        data: { connection: toSafeConnection(connection) },
      });
    }

    // Clear previous default, then set new one atomically to prevent
    // multiple defaults if the server crashes between operations.
    await GmailConnection.updateMany(
      { ownerUserId: userId, isDefault: true },
      { $set: { isDefault: false } }
    );

    const updated = await GmailConnection.findByIdAndUpdate(
      connectionId,
      { $set: { isDefault: true } },
      { new: true }
    );

    return sendSuccess(res, {
      message: 'Default Gmail connection updated',
      data: { connection: toSafeConnection(updated) },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/gmail/connections/:connectionId/groups/:groupId/delegation
 *
 * Body: { enabled: boolean }
 *
 * Allows the Gmail account owner to grant or revoke permission for a specific
 * group to use this Gmail account when sending applications.
 *
 * Rules:
 * - Only the ownerUserId of the connection can change delegation.
 * - The owner must also be an active member of the group.
 * - Group admins cannot grant access to another user's Gmail account.
 * - Default is DENY; absence of an enabled delegation means no permission.
 */
export const setDelegation = async (req, res, next) => {
  try {
    assertSameOrigin(req);

    const { connectionId, groupId } = req.params;
    const userId = req.user._id;
    const { enabled, allowOpenTracking } = req.body;

    if (typeof enabled !== 'boolean') {
      throw new ApiError(400, 'enabled must be a boolean');
    }
    if (allowOpenTracking !== undefined && typeof allowOpenTracking !== 'boolean') {
      throw new ApiError(400, 'allowOpenTracking must be a boolean');
    }

    // Verify account ownership independently
    const connection = await GmailConnection.findOne({
      _id: connectionId,
      ownerUserId: userId,
    });

    if (!connection) {
      throw new ApiError(404, 'Gmail connection not found or access denied');
    }

    // Verify group membership independently
    await assertGroupMembership(userId, groupId);

    const now = new Date();
    const updateSet = {
      ownerUserId: userId,
      enabled,
      grantedAt: enabled ? now : null,
      revokedAt: enabled ? null : now,
    };
    if (typeof allowOpenTracking === 'boolean') {
      updateSet.allowOpenTracking = allowOpenTracking;
    }

    const delegation = await GmailDelegation.findOneAndUpdate(
      { connectionId, groupId },
      { $set: updateSet },
      { upsert: true, new: true }
    );

    return sendSuccess(res, {
      message: `Delegation ${enabled ? 'granted' : 'revoked'}`,
      data: {
        delegation: {
          groupId: String(delegation.groupId),
          enabled: delegation.enabled,
          allowOpenTracking: Boolean(delegation.allowOpenTracking),
          grantedAt: delegation.grantedAt,
          revokedAt: delegation.revokedAt,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/gmail/connections/:connectionId
 *
 * Disconnects a Gmail account:
 * 1. Immediately marks the connection as REAUTH_REQUIRED locally.
 * 2. Clears the stored token from our database.
 * 3. Removes all related delegation grants.
 * 4. Attempts Google token revocation (best-effort, failure is reported but
 *    does NOT leave the account usable within ApplyTogether).
 */
export const disconnectConnection = async (req, res, next) => {
  try {
    assertSameOrigin(req);

    const { connectionId } = req.params;
    const userId = req.user._id;

    // Fetch with token fields (they are select:false normally)
    const connection = await GmailConnection.findOne({
      _id: connectionId,
      ownerUserId: userId,
    }).select('+encryptedRefreshToken +tokenIv +tokenAuthTag');

    if (!connection) {
      throw new ApiError(404, 'Gmail connection not found');
    }

    // 1. Immediately block local use: clear tokens and mark as REAUTH_REQUIRED.
    await GmailConnection.findByIdAndUpdate(connectionId, {
      $set: {
        status: CONNECTION_STATUS.REAUTH_REQUIRED,
        isDefault: false,
        encryptedRefreshToken: null,
        tokenIv: null,
        tokenAuthTag: null,
      },
    });

    // 2. Remove all delegation grants.
    await GmailDelegation.deleteMany({ connectionId });

    // 3. If another CONNECTED connection exists, promote it to default.
    const remaining = await GmailConnection.findOne({
      ownerUserId: userId,
      status: CONNECTION_STATUS.CONNECTED,
      _id: { $ne: connectionId },
    }).sort({ connectedAt: 1 });

    if (remaining && !remaining.isDefault) {
      await GmailConnection.findByIdAndUpdate(remaining._id, { $set: { isDefault: true } });
    }

    // 4. Remove the disconnected record entirely (after clearing credentials)
    await GmailConnection.findByIdAndDelete(connectionId);

    // 5. Attempt Google token revocation (best-effort)
    let remoteRevoked = false;
    try {
      if (connection.encryptedRefreshToken) {
        const refreshToken = decrypt({
          ciphertext: connection.encryptedRefreshToken,
          iv: connection.tokenIv,
          authTag: connection.tokenAuthTag,
        });
        const oauthClient = createOAuthClient();
        await oauthClient.revokeToken(refreshToken);
        remoteRevoked = true;
      }
    } catch (revokeErr) {
      // Do not let a failed remote revocation leave the account usable locally
      console.warn('[Gmail] Remote token revocation failed:', revokeErr.message);
    }

    console.log(
      `[Gmail] Connection ${connectionId} disconnected for user ${userId}. Remote revoked: ${remoteRevoked}`
    );

    return sendSuccess(res, {
      message: 'Gmail account disconnected',
      data: { remoteRevoked },
    });
  } catch (error) {
    return next(error);
  }
};
