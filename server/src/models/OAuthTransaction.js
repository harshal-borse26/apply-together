/**
 * OAuthTransaction model
 *
 * Stores a short-lived (10 minute) record for each OAuth authorization attempt.
 * Bound to the authenticated ApplyTogether user who initiated the flow.
 *
 * Security properties:
 * - stateHash: SHA-256 hash of the random state string (raw state never stored)
 * - nonceHash:  SHA-256 hash of the random nonce passed in the authorization URL
 * - encryptedVerifier / verifierIv / verifierAuthTag: AES-256-GCM encrypted PKCE
 *   code_verifier (raw verifier never stored)
 * - usedAt: set atomically when the transaction is consumed; prevents replay
 * - expiresAt: explicit expiry checked in application logic (do not rely solely
 *   on MongoDB TTL to reject expired transactions)
 */
import mongoose from 'mongoose';

const oauthTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    stateHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    nonceHash: {
      type: String,
      required: true,
    },
    encryptedVerifier: {
      type: String,
      required: true,
    },
    verifierIv: {
      type: String,
      required: true,
    },
    verifierAuthTag: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// MongoDB TTL: auto-delete documents 1 hour after expiry (belt-and-suspenders;
// application logic checks expiresAt explicitly before this fires).
oauthTransactionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

const OAuthTransaction = mongoose.model('OAuthTransaction', oauthTransactionSchema);

export default OAuthTransaction;
