/**
 * Composer Enhancements & Security Test Suite
 *
 * Covers:
 *   1. Recipient validation (To, Cc, Bcc, CRLF guards, email syntax)
 *   2. Rich-text sanitization & plain-text generation (XSS, script stripping, protocol allowlist)
 *   3. MIME message dual-format generation (HTML + plain text) with Cc, Bcc, and multiple attachments
 *   4. Local attachment validation, MIME allowlist, and size limits
 *   5. Draft model CRUD, auto-save upsert, and discard cleanup
 *   6. Sending workflow with Cc, Bcc, rich text, and staged local attachments
 *   7. Re-checking delegation permissions at send time (revoked delegation fails)
 *   8. Post-send draft and staged attachment cleanup (permanent resume untouched)
 */

import { strict as assert } from 'node:assert';
import { describe, it, before, after, beforeEach } from 'node:test';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

// ── Environment Setup ────────────────────────────────────────────────────────
const TEST_KEY = crypto.randomBytes(32).toString('hex');
process.env.GOOGLE_TOKEN_ENCRYPTION_KEY = TEST_KEY;
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5000/api/gmail/oauth/callback';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'test-jwt-secret-for-composer-tests';
process.env.MONGODB_URI = 'mongodb://localhost:27017/applytogether_test_composer';
process.env.EMAIL_RATE_LIMIT = '100';

const { encrypt } = await import('../src/utils/crypto.js');
const { emailService } = await import('../src/services/email.service.js');
const {
  cloudinaryService,
  ALLOWED_ATTACHMENT_MIMES,
  DISALLOWED_EXTENSIONS,
  validateAttachmentFile,
} = await import('../src/services/cloudinary.service.js');
const { sanitizeHtml, htmlToPlainText } = await import('../src/utils/sanitizeHtml.js');
const {
  sendEmailBodySchema,
  saveDraftBodySchema,
} = await import('../src/validators/emailApplication.validator.js');

let User, Group, Membership, Opportunity, Application, ApplicationSubmission, GmailConnection, GmailDelegation, Resume, ApplicationDraft;
let emailAppController;

describe('Composer Enhancements: Rich Text, Recipients, Attachments & Drafts', () => {
  let mockUploadedAssets = [];
  let mockDeletedAssets = [];

  before(async () => {
    // Import models
    User = (await import('../src/models/User.js')).default;
    Group = (await import('../src/models/Group.js')).default;
    Membership = (await import('../src/models/Membership.js')).default;
    Opportunity = (await import('../src/models/Opportunity.js')).default;
    Application = (await import('../src/models/Application.js')).default;
    ApplicationSubmission = (await import('../src/models/ApplicationSubmission.js')).default;
    GmailConnection = (await import('../src/models/GmailConnection.js')).default;
    GmailDelegation = (await import('../src/models/GmailDelegation.js')).default;
    Resume = (await import('../src/models/Resume.js')).default;
    ApplicationDraft = (await import('../src/models/ApplicationDraft.js')).default;

    emailAppController = await import('../src/controllers/emailApplication.controller.js');

    // Connect DB
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI);
    }

    // Mock Cloudinary methods
    cloudinaryService.isConfigured = () => true;
    cloudinaryService.assertConfigured = () => {};

    cloudinaryService.downloadPdf = async (resume) => ({
      buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>%%EOF', 'utf-8'),
      contentType: 'application/pdf',
    });

    cloudinaryService.uploadDraftAttachment = async ({ userId, buffer, filename, mimetype }) => {
      validateAttachmentFile(filename, mimetype, buffer.length);
      const publicId = `applytogether/draft-attachments/${userId}/${crypto.randomBytes(8).toString('hex')}`;
      mockUploadedAssets.push(publicId);
      return {
        publicId,
        bytes: buffer.length,
        format: filename.split('.').pop() || 'bin',
        filename,
        mimetype,
      };
    };

    cloudinaryService.downloadAttachment = async ({ publicId, format, fallbackContentType }) => ({
      buffer: Buffer.from('mock file binary content for attachment', 'utf-8'),
      contentType: fallbackContentType || 'application/octet-stream',
    });

    cloudinaryService.deleteAsset = async (publicId) => {
      mockDeletedAssets.push(publicId);
      return { deleted: true };
    };

    // Mock Google access token and send
    emailService.getAccessToken = async () => 'mock-access-token';
    emailService.sendViaGmailApi = async () => ({ messageId: `msg_${Date.now()}` });
  });

  after(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    mockUploadedAssets = [];
    mockDeletedAssets = [];
    await ApplicationDraft.deleteMany({});
    await ApplicationSubmission.deleteMany({});
    await Application.deleteMany({});
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Recipient Validation & CRLF Injection Guards
  // ───────────────────────────────────────────────────────────────────────────
  describe('Recipient Validation & Security', () => {
    const baseValid = {
      applicantId: new mongoose.Types.ObjectId().toString(),
      gmailConnectionId: new mongoose.Types.ObjectId().toString(),
      recipientEmail: 'recruiter@example.com',
      to: ['recruiter@example.com', 'hr@example.com'],
      cc: ['manager@example.com'],
      bcc: ['records@example.com'],
      subject: 'Application for Role',
      text: 'Message body text.',
    };

    it('accepts multi-recipient To, Cc, and Bcc lists', () => {
      const res = sendEmailBodySchema.safeParse(baseValid);
      assert.ok(res.success, 'Valid multi-recipient body should succeed');
      assert.strictEqual(res.data.to.length, 2);
      assert.strictEqual(res.data.cc.length, 1);
      assert.strictEqual(res.data.bcc.length, 1);
    });

    it('rejects CRLF header injection in Cc or Bcc recipients', () => {
      const ccBad = sendEmailBodySchema.safeParse({
        ...baseValid,
        cc: ['manager@example.com\r\nBcc: evil@attacker.com'],
      });
      assert.strictEqual(ccBad.success, false, 'CRLF injection in Cc must be rejected');

      const bccBad = sendEmailBodySchema.safeParse({
        ...baseValid,
        bcc: ['records@example.com\nInjected-Header: evil'],
      });
      assert.strictEqual(bccBad.success, false, 'CRLF injection in Bcc must be rejected');
    });

    it('rejects invalid email formats in To, Cc, or Bcc', () => {
      const badTo = sendEmailBodySchema.safeParse({
        ...baseValid,
        to: ['valid@example.com', 'invalid-email-address'],
      });
      assert.strictEqual(badTo.success, false, 'Malformed email in To must fail');

      const badCc = sendEmailBodySchema.safeParse({
        ...baseValid,
        cc: ['not-an-email'],
      });
      assert.strictEqual(badCc.success, false, 'Malformed email in Cc must fail');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Rich-Text HTML Sanitization & Plain-Text Generation
  // ───────────────────────────────────────────────────────────────────────────
  describe('Rich-Text Sanitization & Plain-Text Alternatives', () => {
    it('strips dangerous <script> tags, onerror handlers, and javascript: links', () => {
      const dirtyHtml = `
        <p>Dear Hiring Team,</p>
        <script>alert("hacked")</script>
        <img src="x" onerror="alert(1)" />
        <a href="javascript:alert('evil')">Click here</a>
        <a href="https://portfolio.com">My Portfolio</a>
        <b>Strong candidate</b>
      `;

      const cleanHtml = sanitizeHtml(dirtyHtml);

      assert.ok(!cleanHtml.includes('<script>'), 'Must strip script tags');
      assert.ok(!cleanHtml.includes('alert'), 'Must strip alert function code');
      assert.ok(!cleanHtml.includes('onerror'), 'Must strip onerror attributes');
      assert.ok(!cleanHtml.includes('javascript:'), 'Must strip javascript: protocols');
      assert.ok(cleanHtml.includes('<a href="https://portfolio.com"'), 'Must keep safe https: links');
      assert.ok(cleanHtml.includes('rel="noopener noreferrer"'), 'Must add secure rel attributes to links');
      assert.ok(cleanHtml.includes('<b>Strong candidate</b>'), 'Must preserve bold formatting');
    });

    it('converts rich HTML to readable plain text alternatives', () => {
      const html = `
        <p>Dear Team,</p>
        <p>Please check <a href="https://example.com/work">my portfolio</a> for details.</p>
        <ul>
          <li>Experience in Node.js</li>
          <li>Experience in React</li>
        </ul>
        <p>Best regards,<br>Alice</p>
      `;

      const plain = htmlToPlainText(html);

      assert.ok(plain.includes('Dear Team,'), 'Contains intro text');
      assert.ok(plain.includes('my portfolio (https://example.com/work)'), 'Contains formatted link text with URL');
      assert.ok(plain.includes('• Experience in Node.js'), 'Contains bullet list marker');
      assert.ok(plain.includes('Best regards,\nAlice'), 'Contains line break conversion');
      assert.ok(!plain.includes('<'), 'Contains no remaining HTML tags');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Dual-Format MIME Generation with Cc, Bcc, and Multiple Attachments
  // ───────────────────────────────────────────────────────────────────────────
  describe('Dual-Format MIME Generation', () => {
    it('builds MIME with multipart/alternative (HTML + Plain text), Cc, and attachments', async () => {
      const rawBase64 = await emailService.buildMimeMessage({
        from: 'sender@example.com',
        to: ['recruiter@company.com'],
        cc: ['teamlead@company.com'],
        bcc: ['archive@example.com'],
        subject: 'Application for Senior Role',
        text: 'Plain text fallback',
        html: '<p>Rich <b>HTML</b> message</p>',
        attachments: [
          {
            filename: 'portfolio.png',
            content: Buffer.from('fake-image-bytes'),
            contentType: 'image/png',
          },
        ],
        pdfBuffer: Buffer.from('%PDF-1.4\nresume', 'utf-8'),
        pdfFilename: 'Resume.pdf',
      });

      const mimeString = Buffer.from(rawBase64, 'base64url').toString('utf-8');

      assert.ok(mimeString.includes('From: sender@example.com'), 'Contains From header');
      assert.ok(mimeString.includes('To: recruiter@company.com'), 'Contains To header');
      assert.ok(mimeString.includes('Cc: teamlead@company.com'), 'Contains Cc header');
      assert.ok(mimeString.includes('Bcc: archive@example.com'), 'Contains Bcc header for Gmail API');
      assert.ok(mimeString.includes('Content-Type: text/plain'), 'Contains plain-text MIME alternative');
      assert.ok(mimeString.includes('Plain text fallback'), 'Contains plain-text body');
      assert.ok(mimeString.includes('Content-Type: text/html'), 'Contains HTML MIME alternative');
      assert.ok(mimeString.includes('<p>Rich <b>HTML</b> message</p>'), 'Contains HTML body');
      assert.ok(mimeString.includes('filename=portfolio.png'), 'Contains local attachment filename');
      assert.ok(mimeString.includes('filename=Resume.pdf'), 'Contains resume filename');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Local Attachments Validation & Limits
  // ───────────────────────────────────────────────────────────────────────────
  describe('Local Attachment Validation & Allowlist', () => {
    it('allows safe document, image, and data MIME types', () => {
      assert.doesNotThrow(() => {
        validateAttachmentFile('cover_letter.pdf', 'application/pdf', 1024);
        validateAttachmentFile('transcript.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 2048);
        validateAttachmentFile('design.png', 'image/png', 5000);
        validateAttachmentFile('data.csv', 'text/csv', 500);
      });
    });

    it('rejects dangerous executable and script extensions', () => {
      assert.throws(() => {
        validateAttachmentFile('virus.exe', 'application/octet-stream', 100);
      }, /not allowed/i);

      assert.throws(() => {
        validateAttachmentFile('script.sh', 'text/x-shellscript', 100);
      }, /not allowed/i);

      assert.throws(() => {
        validateAttachmentFile('malicious.js', 'text/javascript', 100);
      }, /not allowed/i);

      assert.throws(() => {
        validateAttachmentFile('payload.bat', 'application/x-bat', 100);
      }, /not allowed/i);
    });

    it('rejects files larger than 10 MB individually', () => {
      assert.throws(() => {
        validateAttachmentFile('large_file.pdf', 'application/pdf', 11 * 1024 * 1024);
      }, /10 MB/i);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Server-Persisted Drafts (Create, Restore, Auto-Save, Discard)
  // ───────────────────────────────────────────────────────────────────────────
  describe('Server-Persisted Drafts Workflow', () => {
    let user, group, opp;

    before(async () => {
      user = await User.create({
        name: 'Draft User',
        email: `draft_${Date.now()}@test.edu`,
        passwordHash: 'hashed_pw',
      });

      group = await Group.create({
        name: 'Draft Test Group',
        createdBy: user._id,
      });

      await Membership.create({
        userId: user._id,
        groupId: group._id,
        role: 'member',
        status: 'active',
      });

      opp = await Opportunity.create({
        groupId: group._id,
        createdBy: user._id,
        company: 'Innovate LLC',
        role: 'Full Stack Intern',
        applicationType: 'EMAIL',
        recruiterEmail: 'jobs@innovate.com',
      });
    });

    it('saves, auto-save upserts, and restores drafts across sessions', async () => {
      // 1. Initial draft save
      const draft1 = await ApplicationDraft.create({
        userId: user._id,
        groupId: group._id,
        opportunityId: opp._id,
        applicantId: user._id,
        to: ['jobs@innovate.com'],
        subject: 'My Draft Subject',
        bodyHtml: '<p>Initial draft message</p>',
        bodyText: 'Initial draft message',
      });

      assert.strictEqual(draft1.to[0], 'jobs@innovate.com');
      assert.strictEqual(draft1.subject, 'My Draft Subject');

      // 2. Auto-save upsert: updates existing draft without creating duplicate
      const draft2 = await ApplicationDraft.findOneAndUpdate(
        { userId: user._id, groupId: group._id, opportunityId: opp._id },
        {
          $set: {
            subject: 'Updated Draft Subject',
            bodyHtml: '<p>Updated <b>rich text</b> draft</p>',
            cc: ['mentor@test.edu'],
            lastSavedAt: new Date(),
          },
        },
        { new: true, upsert: true }
      );

      assert.strictEqual(draft2.subject, 'Updated Draft Subject');
      assert.strictEqual(draft2.cc[0], 'mentor@test.edu');

      // Verify only 1 draft exists for this (user, group, opportunity)
      const count = await ApplicationDraft.countDocuments({
        userId: user._id,
        groupId: group._id,
        opportunityId: opp._id,
      });
      assert.strictEqual(count, 1, 'Auto-save must upsert rather than duplicate drafts');
    });

    it('discards draft and cleans up staged Cloudinary attachments', async () => {
      const publicId1 = `applytogether/draft-attachments/${user._id}/file1`;
      const publicId2 = `applytogether/draft-attachments/${user._id}/file2`;

      const draft = await ApplicationDraft.create({
        userId: user._id,
        groupId: group._id,
        opportunityId: opp._id,
        applicantId: user._id,
        subject: 'Draft to discard',
        attachments: [
          { publicId: publicId1, filename: 'doc1.pdf', bytes: 1000, mimetype: 'application/pdf' },
          { publicId: publicId2, filename: 'doc2.png', bytes: 2000, mimetype: 'image/png' },
        ],
      });

      // Simulated controller discard call
      const req = {
        params: { groupId: group._id.toString(), opportunityId: opp._id.toString() },
        user: { _id: user._id },
      };
      let resultData;
      const res = {
        status: () => res,
        json: (payload) => { resultData = payload; },
      };

      await emailAppController.deleteDraft(req, res, () => {});

      // Verify draft is deleted
      const found = await ApplicationDraft.findById(draft._id);
      assert.strictEqual(found, null, 'Draft must be removed from MongoDB');

      // Verify staged Cloudinary attachments were deleted
      assert.ok(mockDeletedAssets.includes(publicId1), 'Staged file 1 must be deleted from Cloudinary');
      assert.ok(mockDeletedAssets.includes(publicId2), 'Staged file 2 must be deleted from Cloudinary');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Complete Send Integration with Cc, Bcc, Rich Text & Staged Attachments
  // ───────────────────────────────────────────────────────────────────────────
  describe('Send Integration & Post-Send Cleanup', () => {
    let user, friend, group, opp, connection, resume;

    before(async () => {
      user = await User.create({
        name: 'Sending User',
        email: `sender_${Date.now()}@test.edu`,
        passwordHash: 'hashed_pw',
      });

      friend = await User.create({
        name: 'Friend Applicant',
        email: `friend_${Date.now()}@test.edu`,
        passwordHash: 'hashed_pw',
      });

      group = await Group.create({
        name: 'Collaboration Group',
        createdBy: user._id,
      });

      await Membership.create([
        { userId: user._id, groupId: group._id, role: 'member', status: 'active' },
        { userId: friend._id, groupId: group._id, role: 'member', status: 'active' },
      ]);

      opp = await Opportunity.create({
        groupId: group._id,
        createdBy: user._id,
        company: 'Cloud Corp',
        role: 'DevOps Engineer',
        applicationType: 'EMAIL',
        recruiterEmail: 'talent@cloudcorp.com',
      });

      const encrypted = encrypt('mock-refresh-token');
      connection = await GmailConnection.create({
        ownerUserId: user._id,
        googleSub: `sub_${Date.now()}`,
        email: 'sender@gmail.com',
        encryptedRefreshToken: encrypted.ciphertext,
        tokenIv: encrypted.iv,
        tokenAuthTag: encrypted.authTag,
        status: 'CONNECTED',
      });

      resume = await Resume.create({
        userId: user._id,
        label: 'Default Resume',
        originalFilename: 'MyResume.pdf',
        publicId: 'applytogether/resumes/user/resume123.pdf',
        bytes: 15000,
        isDefault: true,
      });
    });

    it('sends application with Cc, Bcc, HTML, and staged attachments; purges draft upon success', async () => {
      const stagedPublicId = `applytogether/draft-attachments/${user._id}/extra_doc`;

      // 1. Create active draft with staged attachment
      await ApplicationDraft.create({
        userId: user._id,
        groupId: group._id,
        opportunityId: opp._id,
        applicantId: user._id,
        gmailConnectionId: connection._id,
        resumeId: resume._id,
        to: ['talent@cloudcorp.com'],
        cc: ['cc_colleague@test.edu'],
        bcc: ['bcc_monitor@test.edu'],
        subject: 'Application for DevOps Engineer',
        bodyHtml: '<p>Hello, please find my <b>resume and portfolio</b> attached.</p>',
        attachments: [
          {
            publicId: stagedPublicId,
            filename: 'extra_doc.pdf',
            bytes: 5000,
            mimetype: 'application/pdf',
          },
        ],
      });

      // 2. Invoke send controller
      const idempotencyKey = `key_${Date.now()}_send_test`;
      const req = {
        params: { groupId: group._id.toString(), opportunityId: opp._id.toString() },
        headers: { 'idempotency-key': idempotencyKey },
        user: { _id: user._id },
        body: {
          applicantId: user._id.toString(),
          gmailConnectionId: connection._id.toString(),
          resumeId: resume._id.toString(),
          to: ['talent@cloudcorp.com'],
          cc: ['cc_colleague@test.edu'],
          bcc: ['bcc_monitor@test.edu'],
          subject: 'Application for DevOps Engineer',
          html: '<p>Hello, please find my <b>resume and portfolio</b> attached.</p>',
          stagedAttachmentIds: [stagedPublicId],
        },
      };

      let responseData;
      const res = {
        status: () => res,
        json: (payload) => { responseData = payload; },
      };

      await emailAppController.sendEmailApplication(req, res, (err) => {
        if (err) throw err;
      });

      assert.strictEqual(responseData?.success, true);
      assert.strictEqual(responseData?.data?.submission?.status, 'SENT');
      assert.strictEqual(responseData?.data?.submission?.attachmentsCount, 2); // resume + staged doc

      // Verify draft is removed from database
      const remainingDraft = await ApplicationDraft.findOne({
        userId: user._id,
        groupId: group._id,
        opportunityId: opp._id,
      });
      assert.strictEqual(remainingDraft, null, 'Draft must be purged on successful send');

      // Verify staged attachment was deleted from Cloudinary
      assert.ok(mockDeletedAssets.includes(stagedPublicId), 'Staged attachment must be deleted from Cloudinary');

      // CRITICAL: Permanent resume must NOT be deleted!
      assert.ok(!mockDeletedAssets.includes(resume.publicId), 'Permanent resume must NOT be deleted');
    });

    it('re-checks delegation permissions at send time (revoked delegation fails with 403)', async () => {
      // Create friend's Gmail connection
      const friendEnc = encrypt('friend-refresh-token');
      const friendConn = await GmailConnection.create({
        ownerUserId: friend._id,
        googleSub: `sub_friend_${Date.now()}`,
        email: 'friend@gmail.com',
        encryptedRefreshToken: friendEnc.ciphertext,
        tokenIv: friendEnc.iv,
        tokenAuthTag: friendEnc.authTag,
        status: 'CONNECTED',
      });

      const friendResume = await Resume.create({
        userId: friend._id,
        label: 'Friend Resume',
        originalFilename: 'FriendResume.pdf',
        publicId: 'applytogether/resumes/friend/resume.pdf',
        bytes: 12000,
        isDefault: true,
      });

      // Delegation was enabled when draft was created, but REVOKED before send
      await GmailDelegation.create({
        connectionId: friendConn._id,
        groupId: group._id,
        ownerUserId: friend._id,
        enabled: false, // Revoked!
      });

      const idempotencyKey = `key_${Date.now()}_revoked_delegation`;
      const req = {
        params: { groupId: group._id.toString(), opportunityId: opp._id.toString() },
        headers: { 'idempotency-key': idempotencyKey },
        user: { _id: user._id }, // user sending on behalf of friend
        body: {
          applicantId: friend._id.toString(),
          gmailConnectionId: friendConn._id.toString(),
          resumeId: friendResume._id.toString(),
          recipientEmail: 'recruiter@company.com',
          subject: 'Delegated Application',
          text: 'Hello from friend',
        },
      };

      let errorCaught = null;
      const res = {
        status: () => res,
        json: () => {},
      };

      await emailAppController.sendEmailApplication(req, res, (err) => {
        errorCaught = err;
      });

      assert.ok(errorCaught, 'Must reject when delegation has been revoked');
      assert.strictEqual(errorCaught.statusCode, 403);
      assert.ok(errorCaught.message.includes('not granted permission'), 'Explains missing delegation');
    });
  });
});
