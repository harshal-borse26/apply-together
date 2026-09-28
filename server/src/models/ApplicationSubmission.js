/**
 * ApplicationSubmission model – Phase 8
 *
 * Records each individual email-send attempt for an application.
 * The existing Application model tracks the applicant's overall status
 * (INTERESTED / APPLIED / SKIPPED); this model stores the per-attempt
 * details: who submitted, which Gmail/resume, Gmail API outcome, etc.
 *
 * Design notes:
 * - One Application may have multiple submissions (e.g. a FAILED attempt
 *   followed by a successful retry).
 * - idempotencyKey prevents the same request from producing duplicate sends.
 * - The concurrencyLock index prevents two concurrent requests from both
 *   entering the SENDING state for the same (applicant, opportunity) pair.
 * - Resume contents and OAuth tokens are never stored here.
 */
import mongoose from 'mongoose';

export const SUBMISSION_STATUS = {
  PREPARING: 'PREPARING',
  SENDING: 'SENDING',
  SENT: 'SENT',
  FAILED: 'FAILED',
  UNKNOWN: 'UNKNOWN',
};

export const TRACKING_STATUS = {
  NOT_TRACKED: 'NOT_TRACKED',
  NO_OPEN_DETECTED: 'NO_OPEN_DETECTED',
  OPEN_DETECTED: 'OPEN_DETECTED',
};

export const getTrackingStatus = (sub) => {
  if (sub?.firstOpenDetectedAt) {
    return TRACKING_STATUS.OPEN_DETECTED;
  }
  if (!sub?.trackingEnabled) {
    return TRACKING_STATUS.NOT_TRACKED;
  }
  return TRACKING_STATUS.NO_OPEN_DETECTED;
};

const applicationSubmissionSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      required: true,
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
    },
    applicantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gmailConnectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GmailConnection',
      required: true,
    },
    senderEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      required: false,
      default: null,
    },
    resumeFilename: {
      type: String,
      required: false,
      trim: true,
      default: null,
    },
    cc: {
      type: [String],
      default: [],
    },
    attachmentsCount: {
      type: Number,
      default: 0,
    },
    gmailMessageId: {
      type: String,
      default: null,
    },
    idempotencyKey: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(SUBMISSION_STATUS),
      default: SUBMISSION_STATUS.PREPARING,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    failureCode: {
      type: String,
      default: null,
      maxlength: 200,
    },
    // Open tracking (Phase 9)
    trackingEnabled: {
      type: Boolean,
      default: false,
    },
    trackingTokenHash: {
      type: String,
      default: null,
      select: false, // Never expose raw or hashed tokens by default
    },
    firstOpenDetectedAt: {
      type: Date,
      default: null,
    },
    trackingExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Unique idempotency key – repeated requests with the same key return the
// existing result instead of sending again.
applicationSubmissionSchema.index({ idempotencyKey: 1 }, { unique: true });

// Sparse index on trackingTokenHash for fast lookup of public pixel requests
applicationSubmissionSchema.index(
  { trackingTokenHash: 1 },
  { sparse: true }
);

// Concurrency lock: at most one SENDING or PREPARING submission per
// (applicant, opportunity) pair. This prevents two concurrent requests from
// both reaching Gmail even if they use different idempotency keys.
applicationSubmissionSchema.index(
  { applicantId: 1, opportunityId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: [SUBMISSION_STATUS.PREPARING, SUBMISSION_STATUS.SENDING] },
    },
    name: 'concurrency_lock',
  }
);

// Listing submissions for one application, newest first.
applicationSubmissionSchema.index({ applicationId: 1, createdAt: -1 });

// Lookup by group + opportunity for admin views.
applicationSubmissionSchema.index({ groupId: 1, opportunityId: 1 });

const ApplicationSubmission = mongoose.model(
  'ApplicationSubmission',
  applicationSubmissionSchema
);

export default ApplicationSubmission;
