/**
 * GmailConnection model
 *
 * Stores the persistent, per-user Gmail authorization credentials.
 * Refresh tokens are encrypted at rest with AES-256-GCM (see crypto.js).
 * Tokens are never stored in the User model.
 *
 * Design notes:
 * - Multiple Gmail connections per user are supported.
 * - googleSub is a globally-unique, stable Google identifier. The partial
 *   unique index below prevents the same Google account from being linked
 *   to more than one ApplyTogether user.
 * - isDefault: at most one document per user may have isDefault=true; enforced
 *   by a partial sparse unique index on (ownerUserId, isDefault=true).
 * - status: CONNECTED means a usable refresh token is stored.
 *   REAUTH_REQUIRED means the account must be reconnected before use.
 */
import mongoose from 'mongoose';

export const CONNECTION_STATUS = {
  CONNECTED: 'CONNECTED',
  REAUTH_REQUIRED: 'REAUTH_REQUIRED',
};

const gmailConnectionSchema = new mongoose.Schema(
  {
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    googleSub: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    encryptedRefreshToken: {
      type: String,
      required: false,
      select: false,
    },
    tokenIv: {
      type: String,
      required: false,
      select: false,
    },
    tokenAuthTag: {
      type: String,
      required: false,
      select: false,
    },
    encryptionVersion: {
      type: Number,
      default: 1,
      select: false,
    },
    grantedScopes: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: Object.values(CONNECTION_STATUS),
      default: CONNECTION_STATUS.REAUTH_REQUIRED,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    connectedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent the same Google account (googleSub) from being linked to more than
// one ApplyTogether user.
gmailConnectionSchema.index({ googleSub: 1 }, { unique: true });

// Allow efficient lookup of a user's connections.
gmailConnectionSchema.index({ ownerUserId: 1, status: 1 });

// Enforce at most one default per user. The partial index (isDefault=true)
// means non-default rows are not constrained, while duplicate defaults are
// rejected at the database level.
gmailConnectionSchema.index(
  { ownerUserId: 1, isDefault: 1 },
  {
    unique: true,
    partialFilterExpression: { isDefault: true },
    name: 'unique_default_per_user',
  }
);

const GmailConnection = mongoose.model('GmailConnection', gmailConnectionSchema);

export default GmailConnection;
