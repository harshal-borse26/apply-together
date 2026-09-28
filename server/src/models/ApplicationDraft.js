/**
 * ApplicationDraft model
 *
 * Persists in-progress application drafts per composing user and opportunity.
 * Stored in MongoDB (not Google Gmail drafts API) to keep the existing
 * gmail.send scope unchanged and avoid requiring full gmail.compose permission.
 *
 * Security & Data properties:
 * - Draft ownership belongs strictly to req.user (userId).
 * - Resume and local attachments store only references/publicIds, never binaries.
 * - Membership and delegation permissions are re-checked at send time.
 * - Single draft per user per opportunity enforced by compound unique index.
 */
import mongoose from 'mongoose';

const draftAttachmentSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
      maxLength: 255,
    },
    bytes: {
      type: Number,
      required: true,
      min: 1,
    },
    mimetype: {
      type: String,
      required: true,
      trim: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const applicationDraftSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      required: true,
      index: true,
    },
    applicantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gmailConnectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GmailConnection',
      default: null,
    },
    to: {
      type: [String],
      default: [],
    },
    cc: {
      type: [String],
      default: [],
    },
    bcc: {
      type: [String],
      default: [],
    },
    subject: {
      type: String,
      default: '',
      maxLength: 500,
    },
    bodyHtml: {
      type: String,
      default: '',
      maxLength: 50000,
    },
    bodyText: {
      type: String,
      default: '',
      maxLength: 20000,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    attachments: {
      type: [draftAttachmentSchema],
      default: [],
    },
    // User preference for open-tracking (Phase 9)
    trackingEnabled: {
      type: Boolean,
      default: false,
    },
    lastSavedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// One active draft per composing user per opportunity in a group
applicationDraftSchema.index(
  { userId: 1, groupId: 1, opportunityId: 1 },
  { unique: true }
);

const ApplicationDraft = mongoose.model('ApplicationDraft', applicationDraftSchema);

export default ApplicationDraft;
