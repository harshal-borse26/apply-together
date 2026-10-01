/**
 * Email Application controller – Phase 8 & Gmail Composer Enhancements
 *
 * Endpoints:
 *   GET    .../email-options?applicantId=  – Eligible Gmail + resumes for an applicant
 *   GET    .../draft                       – Load composing user's draft for this opportunity
 *   PUT    .../draft                       – Auto-save or update draft
 *   DELETE .../draft                       – Discard draft and clean up staged attachments
 *   POST   .../draft/attachments           – Upload local draft attachment to Cloudinary
 *   DELETE .../draft/attachments/:publicId – Remove local draft attachment
 *   POST   .../applications/send           – Compose, preview-confirmed, and send
 *   GET    .../applications/submissions    – Submission history for authorized viewers
 *
 * Security properties:
 *   - submittedBy always comes from req.user (session), never the request body.
 *   - Gmail connections, resumes and delegations are re-verified server-side at send time.
 *   - HTML is sanitized on the server with a strict tag/style/href allowlist.
 *   - Draft attachments are stored privately in Cloudinary and purged on send/discard.
 *   - Idempotency key prevents duplicate sends.
 *   - Concurrency lock index prevents parallel sends for the same applicant+opportunity.
 *   - No tokens, signed URLs or Cloudinary secrets reach the client.
 */
import Application from '../models/Application.js';
import ApplicationDraft from '../models/ApplicationDraft.js';
import ApplicationSubmission, {
  SUBMISSION_STATUS,
  TRACKING_STATUS,
  getTrackingStatus,
} from '../models/ApplicationSubmission.js';
import GmailConnection, { CONNECTION_STATUS } from '../models/GmailConnection.js';
import GmailDelegation from '../models/GmailDelegation.js';
import Membership from '../models/Membership.js';
import Opportunity from '../models/Opportunity.js';
import Resume from '../models/Resume.js';
import User from '../models/User.js';
import { cloudinaryService, validateAttachmentFile } from '../services/cloudinary.service.js';
import { emailService } from '../services/email.service.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';
import { sanitizeHtml, htmlToPlainText } from '../utils/sanitizeHtml.js';
import {
  generateTrackingToken,
  hashTrackingToken,
  buildTrackingPixelHtml,
  resolveTrackingBaseUrl,
  DEFAULT_TRACKING_EXPIRY_DAYS,
} from '../utils/tracking.js';
import { env } from '../config/env.js';

// ────────────────────────────────────────────────────────────────────────────
// Rate limiting (durable MongoDB-backed per-user query for serverless & local)
// ────────────────────────────────────────────────────────────────────────────

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX_SENDS = parseInt(process.env.EMAIL_RATE_LIMIT || '20', 10);

const checkRateLimit = async (userId) => {
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
  const count = await ApplicationSubmission.countDocuments({
    submittedBy: userId,
    createdAt: { $gte: windowStart },
  });

  if (count >= RATE_LIMIT_MAX_SENDS) {
    throw new ApiError(
      429,
      `Email send limit reached (${RATE_LIMIT_MAX_SENDS}/hour). Please try again later.`
    );
  }
};

// ────────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────────

const requireActiveMembership = async (userId, groupId) => {
  const m = await Membership.findOne({ userId, groupId, status: 'active' });
  if (!m) throw new ApiError(403, 'You are not an active member of this group');
  return m;
};

const loadOpportunity = async (opportunityId, groupId) => {
  const opp = await Opportunity.findOne({ _id: opportunityId, groupId });
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  return opp;
};

const PDF_SIGNATURE = Buffer.from('%PDF-', 'ascii');
const isPdfBuffer = (buffer) =>
  Buffer.isBuffer(buffer) && buffer.length >= 5 && buffer.subarray(0, 1024).indexOf(PDF_SIGNATURE) !== -1;

const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024; // 20 MB

// ────────────────────────────────────────────────────────────────────────────
// GET  /api/groups/:groupId/opportunities/:opportunityId/email-options
// ────────────────────────────────────────────────────────────────────────────

export const getEmailOptions = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;
    const { applicantId } = req.query;
    const currentUserId = req.user._id;

    // Both the submitting user and the applicant must be active members.
    await requireActiveMembership(currentUserId, groupId);
    const opp = await loadOpportunity(opportunityId, groupId);

    if (opp.applicationType !== 'EMAIL') {
      throw new ApiError(400, 'This opportunity does not use email applications');
    }

    await requireActiveMembership(applicantId, groupId);
    const applicant = await User.findById(applicantId);
    if (!applicant) throw new ApiError(404, 'Applicant not found');

    const isSelf = String(currentUserId) === String(applicantId);

    // Load connected Gmail accounts for the applicant
    let connections = await GmailConnection.find({
      ownerUserId: applicantId,
      status: CONNECTION_STATUS.CONNECTED,
    }).sort({ isDefault: -1, connectedAt: 1 });

    let delegationsMap = new Map();
    if (!isSelf) {
      // For delegated sending, filter to connections with active delegation for this group.
      const delegations = await GmailDelegation.find({
        ownerUserId: applicantId,
        groupId,
        enabled: true,
      });
      delegationsMap = new Map(delegations.map((d) => [String(d.connectionId), d]));
      connections = connections.filter((c) => delegationsMap.has(String(c._id)));
    }

    // Load applicant's resumes
    const resumes = isSelf || connections.length > 0
      ? await Resume.find({ userId: applicantId }).sort({ isDefault: -1, createdAt: -1 })
      : [];

    const safeConnections = connections.map((c) => {
      const delegation = delegationsMap.get(String(c._id));
      const allowOpenTracking = isSelf ? true : Boolean(delegation?.allowOpenTracking);
      return {
        id: String(c._id),
        email: c.email,
        isDefault: c.isDefault,
        allowOpenTracking,
      };
    });

    const safeResumes = resumes.map((r) => ({
      id: String(r._id),
      label: r.label,
      originalFilename: r.originalFilename,
      bytes: r.bytes,
      isDefault: r.isDefault,
    }));

    const allowOpenTracking = isSelf ? true : safeConnections.some((c) => c.allowOpenTracking);
    const publicAppUrl = resolveTrackingBaseUrl({
      publicAppUrl: env.PUBLIC_APP_URL || process.env.PUBLIC_APP_URL || '',
      clientUrl: env.CLIENT_URL || process.env.CLIENT_URL || '',
      nodeEnv: env.NODE_ENV,
    });
    const isTrackingConfigured = Boolean(publicAppUrl);
    const isProduction = env.NODE_ENV === 'production';

    return sendSuccess(res, {
      message: 'Email options retrieved',
      data: {
        applicant: {
          id: String(applicant._id),
          name: applicant.name,
          email: applicant.email,
        },
        isSelf,
        allowOpenTracking,
        isTrackingConfigured,
        isProduction,
        connections: safeConnections,
        resumes: safeResumes,
        recruiterEmail: opp.recruiterEmail || '',
        company: opp.company,
        role: opp.role,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// ────────────────────────────────────────────────────────────────────────────
// DRAFT CONTROLLERS
// ────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/groups/:groupId/opportunities/:opportunityId/draft
 * Retrieve the current composing user's draft for this opportunity.
 */
export const getDraft = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;
    const userId = req.user._id;

    await requireActiveMembership(userId, groupId);
    await loadOpportunity(opportunityId, groupId);

    const draft = await ApplicationDraft.findOne({ userId, groupId, opportunityId });
    return sendSuccess(res, {
      message: 'Draft retrieved',
      data: { draft: draft ? serializeDraft(draft) : null },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/groups/:groupId/opportunities/:opportunityId/draft
 * Upsert the current composing user's draft. Sanitizes rich-text HTML body.
 */
export const saveDraft = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;
    const userId = req.user._id;
    const {
      applicantId,
      gmailConnectionId,
      resumeId,
      to = [],
      cc = [],
      bcc = [],
      subject = '',
      bodyHtml = '',
      bodyText = '',
      trackingEnabled = false,
    } = req.body;

    await requireActiveMembership(userId, groupId);
    await loadOpportunity(opportunityId, groupId);

    const cleanHtml = bodyHtml ? sanitizeHtml(bodyHtml) : '';
    const cleanText = bodyText || (cleanHtml ? htmlToPlainText(cleanHtml) : '');
    const effectiveApplicantId = applicantId || userId;

    const draft = await ApplicationDraft.findOneAndUpdate(
      { userId, groupId, opportunityId },
      {
        $set: {
          applicantId: effectiveApplicantId,
          gmailConnectionId: gmailConnectionId || null,
          resumeId: resumeId || null,
          to: Array.isArray(to) ? to : [],
          cc: Array.isArray(cc) ? cc : [],
          bcc: Array.isArray(bcc) ? bcc : [],
          subject: subject || '',
          bodyHtml: cleanHtml,
          bodyText: cleanText,
          trackingEnabled: Boolean(trackingEnabled),
          lastSavedAt: new Date(),
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return sendSuccess(res, {
      message: 'Draft saved successfully',
      data: { draft: serializeDraft(draft) },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/groups/:groupId/opportunities/:opportunityId/draft
 * Discard draft and purge any staged draft attachments from Cloudinary.
 */
export const deleteDraft = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;
    const userId = req.user._id;

    await requireActiveMembership(userId, groupId);

    const draft = await ApplicationDraft.findOne({ userId, groupId, opportunityId });
    if (draft) {
      if (draft.attachments?.length > 0) {
        await Promise.allSettled(
          draft.attachments.map((a) => cloudinaryService.deleteAsset(a.publicId))
        );
      }
      await ApplicationDraft.deleteOne({ _id: draft._id });
    }

    return sendSuccess(res, {
      message: 'Draft discarded successfully',
      data: { discarded: true },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/groups/:groupId/opportunities/:opportunityId/draft/attachments
 * Upload a local file attachment for the active draft (authenticated Cloudinary storage).
 */
export const uploadDraftAttachment = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;
    const userId = req.user._id;

    await requireActiveMembership(userId, groupId);
    await loadOpportunity(opportunityId, groupId);

    if (!req.file) {
      throw new ApiError(400, 'No file was uploaded');
    }

    validateAttachmentFile(req.file.originalname, req.file.mimetype, req.file.size);

    let draft = await ApplicationDraft.findOne({ userId, groupId, opportunityId });
    const currentBytes = draft?.attachments?.reduce((sum, a) => sum + a.bytes, 0) || 0;
    if (currentBytes + req.file.size > MAX_ATTACHMENT_BYTES) {
      throw new ApiError(400, 'Total attachment size exceeds the 20 MB message limit');
    }

    const uploaded = await cloudinaryService.uploadDraftAttachment({
      userId,
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mimetype: req.file.mimetype,
    });

    const attachmentRecord = {
      publicId: uploaded.publicId,
      filename: uploaded.filename,
      bytes: uploaded.bytes,
      mimetype: uploaded.mimetype,
      uploadedAt: new Date(),
    };

    if (draft) {
      draft.attachments.push(attachmentRecord);
      draft.lastSavedAt = new Date();
      await draft.save();
    } else {
      draft = await ApplicationDraft.create({
        userId,
        groupId,
        opportunityId,
        applicantId: userId,
        attachments: [attachmentRecord],
        lastSavedAt: new Date(),
      });
    }

    const savedAttachment = draft.attachments[draft.attachments.length - 1];

    return sendSuccess(res, {
      status: 201,
      message: 'Attachment uploaded successfully',
      data: {
        attachment: {
          id: String(savedAttachment._id || savedAttachment.publicId),
          publicId: savedAttachment.publicId,
          filename: savedAttachment.filename,
          bytes: savedAttachment.bytes,
          mimetype: savedAttachment.mimetype,
          uploadedAt: savedAttachment.uploadedAt,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/groups/:groupId/opportunities/:opportunityId/draft/attachments/:publicId
 * Remove a staged draft attachment and delete from Cloudinary.
 */
export const deleteDraftAttachment = async (req, res, next) => {
  try {
    const { groupId, opportunityId, publicId } = req.params;
    const userId = req.user._id;

    await requireActiveMembership(userId, groupId);

    const draft = await ApplicationDraft.findOne({ userId, groupId, opportunityId });
    if (!draft) {
      throw new ApiError(404, 'Draft not found');
    }

    const decodedPublicId = decodeURIComponent(publicId);
    const att = draft.attachments.find(
      (a) => a.publicId === decodedPublicId || a.publicId === publicId || String(a._id) === publicId
    );

    if (!att) {
      throw new ApiError(404, 'Attachment not found in draft');
    }

    try {
      await cloudinaryService.deleteAsset(att.publicId);
    } catch {
      // Continue removing from draft even if already deleted from storage
    }

    draft.attachments = draft.attachments.filter((a) => a.publicId !== att.publicId);
    draft.lastSavedAt = new Date();
    await draft.save();

    return sendSuccess(res, {
      message: 'Attachment removed successfully',
      data: { removed: true, publicId: att.publicId },
    });
  } catch (error) {
    return next(error);
  }
};

// ────────────────────────────────────────────────────────────────────────────
// POST /api/groups/:groupId/opportunities/:opportunityId/applications/send
// ────────────────────────────────────────────────────────────────────────────

export const sendEmailApplication = async (req, res, next) => {
  let submission = null;

  try {
    const { groupId, opportunityId } = req.params;
    const {
      applicantId,
      gmailConnectionId,
      resumeId,
      recipientEmail,
      to,
      cc = [],
      bcc = [],
      subject,
      text,
      html,
      stagedAttachmentIds = [],
      trackingEnabled = false,
    } = req.body;

    const submittedBy = req.user._id;
    const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];

    if (!idempotencyKey || typeof idempotencyKey !== 'string' || idempotencyKey.length > 200) {
      throw new ApiError(400, 'A valid Idempotency-Key header is required');
    }

    // ── Check for existing submission with this idempotency key ──────────
    const existing = await ApplicationSubmission.findOne({ idempotencyKey });
    if (existing) {
      return sendSuccess(res, {
        message: 'Duplicate request — returning existing submission result',
        data: { submission: serializeSubmission(existing) },
      });
    }

    // ── Rate limit ───────────────────────────────────────────────────────
    await checkRateLimit(submittedBy);

    // ── Validate group, opportunity, membership ─────────────────────────
    await requireActiveMembership(submittedBy, groupId);
    const opp = await loadOpportunity(opportunityId, groupId);

    if (opp.applicationType !== 'EMAIL') {
      throw new ApiError(400, 'This opportunity does not use email applications');
    }

    await requireActiveMembership(applicantId, groupId);

    const applicant = await User.findById(applicantId);
    if (!applicant) throw new ApiError(404, 'Applicant not found');

    const isSelf = String(submittedBy) === String(applicantId);

    // ── Re-verify Gmail connection ───────────────────────────────────────
    const connection = await GmailConnection.findOne({
      _id: gmailConnectionId,
      ownerUserId: applicantId,
    }).select('+encryptedRefreshToken +tokenIv +tokenAuthTag');

    if (!connection) {
      throw new ApiError(404, 'Gmail connection not found');
    }

    if (connection.status !== CONNECTION_STATUS.CONNECTED) {
      throw new ApiError(400, 'This Gmail account requires reauthorization before sending');
    }

    if (!connection.encryptedRefreshToken) {
      throw new ApiError(400, 'This Gmail account has no stored authorization. Please reconnect.');
    }

    // ── Re-verify delegation for non-self applications ───────────────────
    let delegation = null;
    if (!isSelf) {
      delegation = await GmailDelegation.findOne({
        connectionId: gmailConnectionId,
        groupId,
        enabled: true,
      });
      if (!delegation) {
        throw new ApiError(
          403,
          'The applicant has not granted permission to use this Gmail account for this group. ' +
            'They can enable delegation in Settings → Gmail.'
        );
      }
    }

    // ── Open tracking permission & URL evaluation (Phase 9) ───────────────
    let actualTrackingEnabled = false;
    let rawTrackingToken = null;
    let trackingTokenHash = null;
    let trackingExpiresAt = null;

    const trackingBaseUrl = resolveTrackingBaseUrl({
      publicAppUrl: env.PUBLIC_APP_URL || process.env.PUBLIC_APP_URL || '',
      clientUrl: env.CLIENT_URL || process.env.CLIENT_URL || '',
      nodeEnv: env.NODE_ENV,
    });

    if (trackingEnabled) {
      // 1. For delegated applications, require explicit allowOpenTracking permission.
      // If permission is missing, block tracking without blocking otherwise-authorized sending.
      const isTrackingAuthorized = isSelf || Boolean(delegation?.allowOpenTracking);

      // 2. Validate server-side public HTTPS configuration.
      const hasValidHttpsUrl = Boolean(trackingBaseUrl);

      if (isTrackingAuthorized && hasValidHttpsUrl) {
        actualTrackingEnabled = true;
        rawTrackingToken = generateTrackingToken();
        trackingTokenHash = hashTrackingToken(rawTrackingToken);
        trackingExpiresAt = new Date(
          Date.now() + DEFAULT_TRACKING_EXPIRY_DAYS * 24 * 60 * 60 * 1000
        );
      }
    }

    // ── Determine recipient lists ────────────────────────────────────────
    const primaryRecipients = Array.isArray(to) && to.length > 0
      ? to
      : (recipientEmail ? [recipientEmail] : []);

    if (primaryRecipients.length === 0) {
      throw new ApiError(400, 'At least one recipient email address is required');
    }

    const ccRecipients = Array.isArray(cc) ? cc : [];
    const bccRecipients = Array.isArray(bcc) ? bcc : [];

    // ── Sanitize HTML and prepare dual-alternative body ─────────────────
    const cleanHtml = html ? sanitizeHtml(html) : '';
    const cleanText = (text && text.trim().length > 0)
      ? text
      : (cleanHtml ? htmlToPlainText(cleanHtml) : '');

    if (!cleanText && !cleanHtml) {
      throw new ApiError(400, 'Message body is required');
    }

    // When tracking is enabled, append tracking pixel ONLY to the HTML body.
    // Plain-text alternative is strictly kept free of tracking URLs.
    let finalHtml = cleanHtml;
    if (actualTrackingEnabled && rawTrackingToken) {
      const pixelHtml = buildTrackingPixelHtml(rawTrackingToken, trackingBaseUrl);
      finalHtml = cleanHtml ? `${cleanHtml}\n${pixelHtml}` : `<p>${cleanText}</p>\n${pixelHtml}`;
    }

    // ── Validate optional resume ownership ───────────────────────────────
    let resume = null;
    if (resumeId) {
      resume = await Resume.findOne({ _id: resumeId, userId: applicantId });
      if (!resume) {
        throw new ApiError(404, 'Resume not found or does not belong to the applicant');
      }
    }

    // ── Upsert the Application record ────────────────────────────────────
    const application = await Application.findOneAndUpdate(
      { opportunityId, applicantId },
      { $setOnInsert: { status: 'INTERESTED', submittedBy, appliedAt: new Date() } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    // ── Check user's active draft for staged local attachments ──────────
    const userDraft = await ApplicationDraft.findOne({
      userId: submittedBy,
      groupId,
      opportunityId,
    });

    let stagedAttachments = [];
    if (userDraft && userDraft.attachments?.length > 0) {
      if (Array.isArray(stagedAttachmentIds) && stagedAttachmentIds.length > 0) {
        const allowed = new Set(stagedAttachmentIds);
        stagedAttachments = userDraft.attachments.filter((a) => allowed.has(a.publicId));
      } else {
        stagedAttachments = userDraft.attachments;
      }
    }

    // ── Create the submission record (PREPARING) ─────────────────────────
    try {
      submission = await ApplicationSubmission.create({
        groupId,
        opportunityId,
        applicationId: application._id,
        applicantId,
        submittedBy,
        gmailConnectionId,
        senderEmail: connection.email,
        recipientEmail: primaryRecipients.join(', '),
        cc: ccRecipients,
        subject,
        resumeId: resume?._id || null,
        resumeFilename: resume?.originalFilename || null,
        attachmentsCount: stagedAttachments.length + (resume ? 1 : 0),
        idempotencyKey,
        status: SUBMISSION_STATUS.PREPARING,
        trackingEnabled: actualTrackingEnabled,
        trackingTokenHash,
        trackingExpiresAt,
        firstOpenDetectedAt: null,
      });
    } catch (error) {
      if (error?.code === 11000) {
        if (error.message?.includes('idempotencyKey') || error.keyPattern?.idempotencyKey) {
          const dup = await ApplicationSubmission.findOne({ idempotencyKey });
          if (dup) {
            return sendSuccess(res, {
              message: 'Duplicate request — returning existing submission result',
              data: { submission: serializeSubmission(dup) },
            });
          }
        }
        throw new ApiError(
          409,
          'An application is already being sent for this applicant and opportunity. ' +
            'Please wait for the current attempt to complete.'
        );
      }
      throw error;
    }

    // ── Transition to SENDING ────────────────────────────────────────────
    await ApplicationSubmission.updateOne(
      { _id: submission._id },
      { $set: { status: SUBMISSION_STATUS.SENDING } }
    );

    // ── Download resume PDF from Cloudinary (if attached) ────────────────
    let pdfBuffer = null;
    if (resume) {
      try {
        const file = await cloudinaryService.downloadPdf(resume);
        pdfBuffer = file.buffer;
      } catch {
        await ApplicationSubmission.updateOne(
          { _id: submission._id },
          { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'RESUME_DOWNLOAD_FAILED' } }
        );
        throw new ApiError(502, 'Could not retrieve the resume file. Please try again.');
      }

      if (!isPdfBuffer(pdfBuffer)) {
        await ApplicationSubmission.updateOne(
          { _id: submission._id },
          { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'INVALID_PDF' } }
        );
        throw new ApiError(422, 'The stored resume file is not a valid PDF.');
      }
    }

    // ── Download staged local attachments from Cloudinary ────────────────
    const compiledAttachments = [];
    let aggregateBytes = pdfBuffer ? pdfBuffer.length : 0;

    for (const staged of stagedAttachments) {
      try {
        const downloaded = await cloudinaryService.downloadAttachment({
          publicId: staged.publicId,
          format: staged.mimetype,
          fallbackContentType: staged.mimetype,
        });
        aggregateBytes += downloaded.buffer.length;
        if (aggregateBytes > MAX_ATTACHMENT_BYTES) {
          await ApplicationSubmission.updateOne(
            { _id: submission._id },
            { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'ATTACHMENTS_TOO_LARGE' } }
          );
          throw new ApiError(422, 'Total email attachments exceed the 20 MB message size limit.');
        }
        compiledAttachments.push({
          filename: staged.filename,
          content: downloaded.buffer,
          contentType: downloaded.contentType,
        });
      } catch (err) {
        if (err instanceof ApiError) throw err;
        await ApplicationSubmission.updateOne(
          { _id: submission._id },
          { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'ATTACHMENT_DOWNLOAD_FAILED' } }
        );
        throw new ApiError(502, `Could not retrieve attachment "${staged.filename}". Please try again.`);
      }
    }

    if (aggregateBytes > MAX_ATTACHMENT_BYTES) {
      await ApplicationSubmission.updateOne(
        { _id: submission._id },
        { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'ATTACHMENT_TOO_LARGE' } }
      );
      throw new ApiError(422, 'Total email size exceeds the maximum limit (20 MB).');
    }

    // ── Build the dual-format MIME message ───────────────────────────────
    let rawMime;
    try {
      rawMime = await emailService.buildMimeMessage({
        from: connection.email,
        to: primaryRecipients,
        cc: ccRecipients,
        bcc: bccRecipients,
        subject,
        text: cleanText,
        html: finalHtml || undefined,
        attachments: compiledAttachments,
        pdfBuffer: pdfBuffer || undefined,
        pdfFilename: resume?.originalFilename || undefined,
      });
    } catch {
      await ApplicationSubmission.updateOne(
        { _id: submission._id },
        { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'MIME_BUILD_FAILED' } }
      );
      throw new ApiError(500, 'Could not compose the email message.');
    }

    // ── Obtain access token ──────────────────────────────────────────────
    let accessToken;
    try {
      accessToken = await emailService.getAccessToken({
        encryptedRefreshToken: connection.encryptedRefreshToken,
        tokenIv: connection.tokenIv,
        tokenAuthTag: connection.tokenAuthTag,
      });
    } catch {
      await GmailConnection.updateOne(
        { _id: connection._id },
        { $set: { status: CONNECTION_STATUS.REAUTH_REQUIRED } }
      );
      await ApplicationSubmission.updateOne(
        { _id: submission._id },
        { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'AUTH_EXPIRED' } }
      );
      throw new ApiError(
        403,
        'Gmail authorization has expired or been revoked. The account owner must reconnect in Settings → Gmail.'
      );
    }

    // ── Send via Gmail API ───────────────────────────────────────────────
    let gmailResult;
    try {
      gmailResult = await emailService.sendViaGmailApi({
        accessToken,
        raw: rawMime,
      });
    } catch (error) {
      const gmailStatus = error?.response?.status || error?.code;

      if (
        error?.code === 'ECONNABORTED' ||
        error?.code === 'ETIMEDOUT' ||
        error?.code === 'ENOTFOUND' ||
        gmailStatus === 408 ||
        gmailStatus === 504
      ) {
        await ApplicationSubmission.updateOne(
          { _id: submission._id },
          { $set: { status: SUBMISSION_STATUS.UNKNOWN, failureCode: 'NETWORK_TIMEOUT' } }
        );
        throw new ApiError(
          504,
          'The send request timed out after it may have reached Gmail. ' +
            "Please check the applicant's Gmail Sent folder before retrying."
        );
      }

      if (gmailStatus === 429) {
        await ApplicationSubmission.updateOne(
          { _id: submission._id },
          { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'GMAIL_RATE_LIMIT' } }
        );
        throw new ApiError(429, 'Gmail rate limit exceeded. Please try again later.');
      }

      if (gmailStatus === 401 || gmailStatus === 403) {
        await GmailConnection.updateOne(
          { _id: connection._id },
          { $set: { status: CONNECTION_STATUS.REAUTH_REQUIRED } }
        );
        await ApplicationSubmission.updateOne(
          { _id: submission._id },
          { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: 'AUTH_REVOKED' } }
        );
        throw new ApiError(
          403,
          'Gmail rejected the send request. The account owner may need to reconnect in Settings → Gmail.'
        );
      }

      const sanitizedCode = String(gmailStatus || 'GMAIL_SEND_FAILED').slice(0, 200);
      await ApplicationSubmission.updateOne(
        { _id: submission._id },
        { $set: { status: SUBMISSION_STATUS.FAILED, failureCode: sanitizedCode } }
      );
      throw new ApiError(502, 'Gmail could not send the email. Please try again.');
    }

    // ── Success: Gmail accepted message ──────────────────────────────────
    const sentAt = new Date();

    try {
      await ApplicationSubmission.updateOne(
        { _id: submission._id },
        {
          $set: {
            status: SUBMISSION_STATUS.SENT,
            gmailMessageId: gmailResult.messageId,
            sentAt,
          },
        }
      );

      await Application.updateOne(
        { _id: application._id },
        {
          $set: {
            status: 'APPLIED',
            submittedBy,
            appliedAt: sentAt,
          },
        }
      );

      // Clean up staged local attachments and draft (without deleting permanent resumes)
      if (userDraft) {
        if (userDraft.attachments?.length > 0) {
          await Promise.allSettled(
            userDraft.attachments.map((a) => cloudinaryService.deleteAsset(a.publicId))
          );
        }
        await ApplicationDraft.deleteOne({ _id: userDraft._id });
      }
    } catch (dbError) {
      console.error(
        '[EmailApp] DB write failed after Gmail accepted message. Submission:',
        submission._id.toString(),
        'Gmail ID:',
        gmailResult.messageId,
        'Error:',
        dbError.message
      );

      try {
        await ApplicationSubmission.updateOne(
          { _id: submission._id },
          {
            $set: {
              status: SUBMISSION_STATUS.UNKNOWN,
              gmailMessageId: gmailResult.messageId,
              sentAt,
              failureCode: 'DB_WRITE_FAILED_AFTER_SEND',
            },
          }
        );
      } catch {
        // Ignored
      }

      const freshSubmission = await ApplicationSubmission.findById(submission._id);
      return sendSuccess(res, {
        status: 200,
        message:
          'The email was likely sent, but we could not confirm the result. ' +
          "Please check the applicant's Gmail Sent folder.",
        data: { submission: serializeSubmission(freshSubmission || submission) },
      });
    }

    const finalSubmission = await ApplicationSubmission.findById(submission._id);

    return sendSuccess(res, {
      status: 200,
      message: 'Application email sent successfully',
      data: { submission: serializeSubmission(finalSubmission) },
    });
  } catch (error) {
    return next(error);
  }
};

// ────────────────────────────────────────────────────────────────────────────
// GET /api/groups/:groupId/opportunities/:opportunityId/applications/submissions
// ────────────────────────────────────────────────────────────────────────────

export const getSubmissions = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;
    const currentUserId = String(req.user._id);

    await requireActiveMembership(req.user._id, groupId);
    await loadOpportunity(opportunityId, groupId);

    const submissions = await ApplicationSubmission.find({
      groupId,
      opportunityId,
    }).sort({ createdAt: -1 });

    const userIds = [
      ...new Set(submissions.flatMap((s) => [String(s.applicantId), String(s.submittedBy)])),
    ];
    const users = await User.find({ _id: { $in: userIds } }).select('name email');
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const result = submissions.map((sub) => {
      const isAuthorized =
        String(sub.applicantId) === currentUserId ||
        String(sub.submittedBy) === currentUserId;

      const applicantUser = userMap.get(String(sub.applicantId));
      const submitterUser = userMap.get(String(sub.submittedBy));
      const applicantName = applicantUser ? applicantUser.name : 'Unknown';
      const submittedByName = submitterUser ? submitterUser.name : 'Unknown';

      if (isAuthorized) {
        return {
          ...serializeSubmission(sub),
          applicantName,
          submittedByName,
        };
      }

      return {
        id: String(sub._id),
        applicantId: String(sub.applicantId),
        applicantName,
        submittedByName,
        status: sub.status,
        sentAt: sub.sentAt,
        createdAt: sub.createdAt,
      };
    });

    return sendSuccess(res, {
      message: 'Submissions retrieved',
      data: { submissions: result },
    });
  } catch (error) {
    return next(error);
  }
};

// ────────────────────────────────────────────────────────────────────────────
// PATCH /api/groups/:groupId/opportunities/:opportunityId/applications/submissions/:submissionId/disable-tracking
// ────────────────────────────────────────────────────────────────────────────

export const disableTracking = async (req, res, next) => {
  try {
    const { groupId, opportunityId, submissionId } = req.params;
    const currentUserId = String(req.user._id);

    await requireActiveMembership(req.user._id, groupId);
    await loadOpportunity(opportunityId, groupId);

    const submission = await ApplicationSubmission.findOne({
      _id: submissionId,
      groupId,
      opportunityId,
    });

    if (!submission) {
      throw new ApiError(404, 'Submission not found');
    }

    const isApplicant = String(submission.applicantId) === currentUserId;
    const isSubmitter = String(submission.submittedBy) === currentUserId;

    if (!isApplicant && !isSubmitter) {
      throw new ApiError(403, 'Only the applicant or submitting member may manage email tracking');
    }

    // Disable future tracking without deleting submission or altering delivery status
    submission.trackingEnabled = false;
    await submission.save();

    return sendSuccess(res, {
      message: 'Email tracking has been disabled for this submission',
      data: { submission: serializeSubmission(submission) },
    });
  } catch (error) {
    return next(error);
  }
};

// ────────────────────────────────────────────────────────────────────────────
// Serialization
// ────────────────────────────────────────────────────────────────────────────

const serializeDraft = (draft) => {
  if (!draft) return null;
  return {
    id: String(draft._id),
    userId: String(draft.userId),
    groupId: String(draft.groupId),
    opportunityId: String(draft.opportunityId),
    applicantId: String(draft.applicantId),
    gmailConnectionId: draft.gmailConnectionId ? String(draft.gmailConnectionId) : null,
    to: draft.to || [],
    cc: draft.cc || [],
    bcc: draft.bcc || [],
    subject: draft.subject || '',
    bodyHtml: draft.bodyHtml || '',
    bodyText: draft.bodyText || '',
    resumeId: draft.resumeId ? String(draft.resumeId) : null,
    attachments: (draft.attachments || []).map((att) => ({
      id: String(att._id || att.publicId),
      publicId: att.publicId,
      filename: att.filename,
      bytes: att.bytes,
      mimetype: att.mimetype,
      uploadedAt: att.uploadedAt,
    })),
    trackingEnabled: Boolean(draft.trackingEnabled),
    lastSavedAt: draft.lastSavedAt,
    createdAt: draft.createdAt,
    updatedAt: draft.updatedAt,
  };
};

const serializeSubmission = (sub) => ({
  id: String(sub._id),
  groupId: String(sub.groupId),
  opportunityId: String(sub.opportunityId),
  applicationId: String(sub.applicationId),
  applicantId: String(sub.applicantId),
  submittedBy: String(sub.submittedBy),
  senderEmail: sub.senderEmail,
  recipientEmail: sub.recipientEmail,
  cc: sub.cc || [],
  subject: sub.subject,
  resumeId: sub.resumeId ? String(sub.resumeId) : null,
  resumeFilename: sub.resumeFilename || null,
  attachmentsCount: sub.attachmentsCount || 0,
  gmailMessageId: sub.gmailMessageId,
  idempotencyKey: sub.idempotencyKey,
  status: sub.status,
  sentAt: sub.sentAt,
  failureCode: sub.failureCode,
  trackingEnabled: Boolean(sub.trackingEnabled),
  trackingStatus: getTrackingStatus(sub),
  firstOpenDetectedAt: sub.firstOpenDetectedAt || null,
  trackingExpiresAt: sub.trackingExpiresAt || null,
  createdAt: sub.createdAt,
  updatedAt: sub.updatedAt,
});
