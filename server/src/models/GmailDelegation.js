/**
 * GmailDelegation model
 *
 * Records group-specific permission for group members to use the owner's
 * Gmail account when sending applications.
 *
 * Design notes:
 * - Default is DENY. Only an explicitly enabled delegation grants permission.
 * - Only the account owner can change delegation.
 * - One record per (connectionId, groupId) pair.
 * - enabled=false records are retained for audit purposes (revokedAt is set).
 */
import mongoose from 'mongoose';

const gmailDelegationSchema = new mongoose.Schema(
  {
    connectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GmailConnection',
      required: true,
    },
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    // Explicit permission for open-tracking on delegated sends (Phase 9)
    allowOpenTracking: {
      type: Boolean,
      default: false,
    },
    grantedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// One delegation record per connection and group.
gmailDelegationSchema.index({ connectionId: 1, groupId: 1 }, { unique: true });

// Efficient lookup of all delegations for a connection.
gmailDelegationSchema.index({ connectionId: 1, enabled: 1 });

// Efficient lookup of all groups an owner has delegated to.
gmailDelegationSchema.index({ ownerUserId: 1, groupId: 1 });

const GmailDelegation = mongoose.model('GmailDelegation', gmailDelegationSchema);

export default GmailDelegation;
