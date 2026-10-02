/**
 * Phase 8 – Email Application Workflow Tests
 *
 * Tests cover all 15 requirements from Section 11 of the specification:
 *   1. Self-application from the user's own Gmail.
 *   2. Sending on behalf of a member with valid group-specific delegation.
 *   3. Rejection when delegation is disabled or revoked.
 *   4. Rejection for users outside the active group.
 *   5. Applicant-specific Gmail and resume selection (getEmailOptions).
 *   6. MIME generation and correct PDF attachment (MailComposer).
 *   7. Recipient and subject validation (CRLF injection guard, lengths).
 *   8. Successful Gmail response updates Application to APPLIED.
 *   9. Definite sending failures do not mark the application APPLIED.
 *  10. Ambiguous outcomes are marked UNKNOWN and cannot be automatically retried.
 *  11. Duplicate (idempotency key) and concurrent requests cannot cause duplicate sends.
 *  12. Submission privacy and group isolation (redacted for unauthorized members).
 *  13. My Applications and shared status updates.
 *  14. Existing LINK application behaviour remains unchanged.
 *  15. Reauthorization and connection failures are handled safely (marks REAUTH_REQUIRED).
 *
 * All external calls (Google API, Cloudinary) are mocked.
 *
 * Run: node --test server/tests/emailApplication.test.js
 */

import { strict as assert } from 'node:assert';
import { describe, it, before, after, beforeEach } from 'node:test';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

// ── Set up test environment before any imports ────────────────────────────
const TEST_KEY = crypto.randomBytes(32).toString('hex');
process.env.GOOGLE_TOKEN_ENCRYPTION_KEY = TEST_KEY;
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5000/api/gmail/oauth/callback';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'test-jwt-secret-for-phase8-tests';
process.env.MONGODB_URI = 'mongodb://localhost:27017/applytogether_test_phase8';
process.env.EMAIL_RATE_LIMIT = '50';

const { encrypt } = await import('../src/utils/crypto.js');
const { emailService } = await import('../src/services/email.service.js');
const { cloudinaryService } = await import('../src/services/cloudinary.service.js');
const {
  emailOptionsQuerySchema,
  sendEmailBodySchema,
} = await import('../src/validators/emailApplication.validator.js');

let User, Group, Membership, Opportunity, Application, ApplicationSubmission, GmailConnection, GmailDelegation, Resume;
let emailAppController;
let appController;

// ─────────────────────────────────────────────────────────────────────────
// SECTION 1: MIME Generation & Attachment (email.service)
// ─────────────────────────────────────────────────────────────────────────

describe('MIME Message Generation', () => {
  it('builds RFC-compliant Base64URL-encoded MIME message with PDF attachment', async () => {
    const pdfContent = '%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF';
    const pdfBuffer = Buffer.from(pdfContent, 'utf-8');

    const base64urlRaw = await emailService.buildMimeMessage({
      from: 'applicant@gmail.com',
      to: 'recruiter@company.com',
      subject: 'Application for Software Engineer at TechCorp',
      text: 'Dear Hiring Team,\n\nPlease find my resume attached.\n\nBest regards,\nApplicant',
      pdfBuffer,
      pdfFilename: 'Resume_2026.pdf',
    });

    assert.ok(typeof base64urlRaw === 'string', 'Should return a string');
    assert.ok(/^[A-Za-z0-9_-]+$/.test(base64urlRaw), 'Should be valid base64url characters');

    // Decode and inspect MIME structure
    const decoded = Buffer.from(base64urlRaw, 'base64url').toString('utf-8');

    assert.ok(decoded.includes('From: applicant@gmail.com'), 'Contains From header');
    assert.ok(decoded.includes('To: recruiter@company.com'), 'Contains To header');
    assert.ok(decoded.includes('Subject: Application for Software Engineer at TechCorp'), 'Contains Subject header');
    assert.ok(decoded.includes('Please find my resume attached.'), 'Contains message body');
    assert.ok(decoded.includes('Resume_2026.pdf'), 'Contains PDF filename');
    assert.ok(decoded.includes('application/pdf'), 'Contains application/pdf Content-Type');
  });
});

// ─────────────────────────────────────────────────────────────────────────
// SECTION 2: Request Validation & Header-Injection Guard
// ─────────────────────────────────────────────────────────────────────────

describe('Validator & Header-Injection Guard', () => {
  const validBody = {
    applicantId: new mongoose.Types.ObjectId().toString(),
    gmailConnectionId: new mongoose.Types.ObjectId().toString(),
    resumeId: new mongoose.Types.ObjectId().toString(),
    recipientEmail: 'recruiter@company.com',
    subject: 'Application for Engineer',
    text: 'Hello, please find my application attached.',
  };

  it('accepts valid email send request body', () => {
    const res = sendEmailBodySchema.safeParse(validBody);
    assert.ok(res.success, 'Valid body should pass validation');
  });

  it('rejects CRLF header injection in recipient email (CR or LF)', () => {
    const crResult = sendEmailBodySchema.safeParse({
      ...validBody,
      recipientEmail: 'recruiter@company.com\rBcc: evil@attacker.com',
    });
    assert.strictEqual(crResult.success, false, 'CRLF injection in recipient should be rejected');

    const lfResult = sendEmailBodySchema.safeParse({
      ...validBody,
      recipientEmail: 'recruiter@company.com\nBcc: evil@attacker.com',
    });
    assert.strictEqual(lfResult.success, false, 'LF injection in recipient should be rejected');
  });

  it('rejects CRLF header injection in subject', () => {
    const crResult = sendEmailBodySchema.safeParse({
      ...validBody,
      subject: 'Application\r\nInjected-Header: evil',
    });
    assert.strictEqual(crResult.success, false, 'CRLF injection in subject should be rejected');
  });

  it('rejects invalid recipient email formats', () => {
    const res = sendEmailBodySchema.safeParse({
      ...validBody,
      recipientEmail: 'not-an-email',
    });
    assert.strictEqual(res.success, false, 'Invalid email format must fail');
  });

  it('rejects empty or excessively long subject', () => {
    const emptySub = sendEmailBodySchema.safeParse({
      ...validBody,
      subject: '   ',
    });
    assert.strictEqual(emptySub.success, false, 'Empty subject must fail');

    const longSub = sendEmailBodySchema.safeParse({
      ...validBody,
      subject: 'a'.repeat(501),
    });
    assert.strictEqual(longSub.success, false, 'Subject > 500 chars must fail');
  });

  it('rejects empty message or message > 10,000 characters', () => {
    const emptyText = sendEmailBodySchema.safeParse({
      ...validBody,
      text: '',
    });
    assert.strictEqual(emptyText.success, false, 'Empty message text must fail');

    const longText = sendEmailBodySchema.safeParse({
      ...validBody,
      text: 'a'.repeat(10001),
    });
    assert.strictEqual(longText.success, false, 'Message > 10,000 chars must fail');
  });
});

// ─────────────────────────────────────────────────────────────────────────
// SECTION 3: Database Models & Workflow Integration
// ─────────────────────────────────────────────────────────────────────────

describe('Phase 8 Database Models and Email Workflow', () => {
  let userSelf, userFriend, userOther;
  let group;
  let memSelf, memFriend;
  let oppEmail, oppLink;
  let connSelf, connFriend;
  let resumeSelf, resumeFriend;

  before(async () => {
    try {
      await mongoose.connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 4000,
      });

      User = (await import('../src/models/User.js')).default;
      Group = (await import('../src/models/Group.js')).default;
      Membership = (await import('../src/models/Membership.js')).default;
      Opportunity = (await import('../src/models/Opportunity.js')).default;
      Application = (await import('../src/models/Application.js')).default;
      ApplicationSubmission = (await import('../src/models/ApplicationSubmission.js')).default;
      GmailConnection = (await import('../src/models/GmailConnection.js')).default;
      GmailDelegation = (await import('../src/models/GmailDelegation.js')).default;
      Resume = (await import('../src/models/Resume.js')).default;

      emailAppController = await import('../src/controllers/emailApplication.controller.js');
      appController = await import('../src/controllers/application.controller.js');

      // Ensure clean state from any previous aborted run
      await User.deleteMany({ email: { $in: ['alice@example.edu', 'bob@example.edu', 'charlie@example.edu'] } });
      await GmailConnection.deleteMany({ googleSub: { $in: ['google_sub_alice', 'google_sub_bob'] } });

      // Create test users
      userSelf = await User.create({
        name: 'Alice Applicant',
        email: 'alice@example.edu',
        passwordHash: 'hashed_pw',
      });

      userFriend = await User.create({
        name: 'Bob Friend',
        email: 'bob@example.edu',
        passwordHash: 'hashed_pw',
      });

      userOther = await User.create({
        name: 'Charlie Outsider',
        email: 'charlie@example.edu',
        passwordHash: 'hashed_pw',
      });

      // Create group
      group = await Group.create({
        name: 'Tech Job Hunt Group',
        createdBy: userSelf._id,
      });

      // Memberships
      memSelf = await Membership.create({
        userId: userSelf._id,
        groupId: group._id,
        role: 'owner',
        status: 'active',
      });

      memFriend = await Membership.create({
        userId: userFriend._id,
        groupId: group._id,
        role: 'member',
        status: 'active',
      });

      // Opportunities
      oppEmail = await Opportunity.create({
        groupId: group._id,
        createdBy: userSelf._id,
        company: 'Stripe',
        role: 'Software Engineer',
        applicationType: 'EMAIL',
        recruiterEmail: 'jobs@stripe.com',
      });

      oppLink = await Opportunity.create({
        groupId: group._id,
        createdBy: userSelf._id,
        company: 'Google',
        role: 'Frontend Engineer',
        applicationType: 'LINK',
        applicationUrl: 'https://careers.google.com/jobs/123',
      });

      // Encrypted tokens
      const { ciphertext, iv, authTag } = encrypt('refresh_token_secret_123');

      // Gmail connections
      connSelf = await GmailConnection.create({
        ownerUserId: userSelf._id,
        email: 'alice@gmail.com',
        googleSub: 'google_sub_alice',
        encryptedRefreshToken: ciphertext,
        tokenIv: iv,
        tokenAuthTag: authTag,
        scope: ['https://www.googleapis.com/auth/gmail.send'],
        status: 'CONNECTED',
        isDefault: true,
      });

      connFriend = await GmailConnection.create({
        ownerUserId: userFriend._id,
        email: 'bob@gmail.com',
        googleSub: 'google_sub_bob',
        encryptedRefreshToken: ciphertext,
        tokenIv: iv,
        tokenAuthTag: authTag,
        scope: ['https://www.googleapis.com/auth/gmail.send'],
        status: 'CONNECTED',
        isDefault: true,
      });

      // Resumes
      resumeSelf = await Resume.create({
        userId: userSelf._id,
        label: 'Alice Swe Resume',
        originalFilename: 'Alice_Resume.pdf',
        publicId: 'resumes/alice/res123.pdf',
        bytes: 102400,
        isDefault: true,
      });

      resumeFriend = await Resume.create({
        userId: userFriend._id,
        label: 'Bob Backend Resume',
        originalFilename: 'Bob_Resume.pdf',
        publicId: 'resumes/bob/res456.pdf',
        bytes: 204800,
        isDefault: true,
      });
    } catch (err) {
      console.error('[Test Setup Error]', err);
      throw err;
    }
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await User.deleteMany({ _id: { $in: [userSelf?._id, userFriend?._id, userOther?._id] } });
      await Group.deleteOne({ _id: group?._id });
      await Membership.deleteMany({ groupId: group?._id });
      await Opportunity.deleteMany({ groupId: group?._id });
      await Application.deleteMany({ opportunityId: { $in: [oppEmail?._id, oppLink?._id] } });
      await ApplicationSubmission.deleteMany({ groupId: group?._id });
      await GmailConnection.deleteMany({ _id: { $in: [connSelf?._id, connFriend?._id] } });
      await GmailDelegation.deleteMany({ groupId: group?._id });
      await Resume.deleteMany({ _id: { $in: [resumeSelf?._id, resumeFriend?._id] } });
      await mongoose.disconnect();
    }
  });

  const skip = () => mongoose.connection.readyState !== 1;

  // Mock response helper
  const createMockRes = () => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.body = data;
        return this;
      },
    };
    return res;
  };

  // Helper for mock PDF
  const samplePdfBuffer = Buffer.from('%PDF-1.4 sample pdf content %%EOF', 'utf-8');

  it('1. getEmailOptions: returns user own Gmail and resume without requiring delegation', async () => {
    if (skip()) return;

    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      query: { applicantId: userSelf._id.toString() },
      user: userSelf,
    };
    const res = createMockRes();

    await emailAppController.getEmailOptions(req, res, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.isSelf, true);
    assert.strictEqual(res.body.data.connections.length, 1);
    assert.strictEqual(res.body.data.connections[0].email, 'alice@gmail.com');
    assert.strictEqual(res.body.data.resumes.length, 1);
    assert.strictEqual(res.body.data.resumes[0].originalFilename, 'Alice_Resume.pdf');
  });

  it('2. getEmailOptions: delegated friend with NO delegation returns 0 connections', async () => {
    if (skip()) return;

    // Alice wants to check options for Bob, but Bob hasn't granted delegation yet
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      query: { applicantId: userFriend._id.toString() },
      user: userSelf,
    };
    const res = createMockRes();

    await emailAppController.getEmailOptions(req, res, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.data.isSelf, false);
    assert.strictEqual(res.body.data.connections.length, 0, 'No connections should be returned without delegation');
  });

  it('3. getEmailOptions: delegated friend WITH enabled delegation returns authorized connection and resume', async () => {
    if (skip()) return;

    // Bob grants delegation to the group
    await GmailDelegation.create({
      connectionId: connFriend._id,
      ownerUserId: userFriend._id,
      groupId: group._id,
      enabled: true,
      grantedAt: new Date(),
    });

    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      query: { applicantId: userFriend._id.toString() },
      user: userSelf,
    };
    const res = createMockRes();

    await emailAppController.getEmailOptions(req, res, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.data.isSelf, false);
    assert.strictEqual(res.body.data.connections.length, 1);
    assert.strictEqual(res.body.data.connections[0].email, 'bob@gmail.com');
    assert.strictEqual(res.body.data.resumes.length, 1);
    assert.strictEqual(res.body.data.resumes[0].originalFilename, 'Bob_Resume.pdf');

    // Clean up delegation for subsequent test cases
    await GmailDelegation.deleteMany({ groupId: group._id });
  });

  it('4. Rejection for users outside the active group', async () => {
    if (skip()) return;

    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      query: { applicantId: userSelf._id.toString() },
      user: userOther, // Not in group
    };
    const res = createMockRes();

    let capturedError = null;
    await emailAppController.getEmailOptions(req, res, (err) => {
      capturedError = err;
    });

    assert.ok(capturedError, 'Should reject non-member');
    assert.strictEqual(capturedError.statusCode, 403);
  });

  it('5. Rejection when sending email for LINK opportunity', async () => {
    if (skip()) return;

    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppLink._id.toString() },
      query: { applicantId: userSelf._id.toString() },
      user: userSelf,
    };
    const res = createMockRes();

    let capturedError = null;
    await emailAppController.getEmailOptions(req, res, (err) => {
      capturedError = err;
    });

    assert.ok(capturedError);
    assert.strictEqual(capturedError.statusCode, 400);
    assert.ok(capturedError.message.includes('does not use email applications'));
  });

  it('6. Self-application: successful email send updates Application to APPLIED and records submission', async () => {
    if (skip()) return;

    // Mock Cloudinary download
    const origDownload = cloudinaryService.downloadPdf;
    cloudinaryService.downloadPdf = async () => ({
      buffer: samplePdfBuffer,
      contentType: 'application/pdf',
    });

    // Mock Email service send
    const origGetToken = emailService.getAccessToken;
    const origSend = emailService.sendViaGmailApi;
    emailService.getAccessToken = async () => 'mock_access_token_123';
    emailService.sendViaGmailApi = async () => ({ messageId: 'gmail_msg_id_001' });

    const key = `test-key-self-${Date.now()}`;
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': key },
      body: {
        applicantId: userSelf._id.toString(),
        gmailConnectionId: connSelf._id.toString(),
        resumeId: resumeSelf._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Application for Software Engineer',
        text: 'Hello, please find my application attached.',
      },
      user: userSelf,
    };
    const res = createMockRes();

    await emailAppController.sendEmailApplication(req, res, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.submission.status, 'SENT');
    assert.strictEqual(res.body.data.submission.gmailMessageId, 'gmail_msg_id_001');

    // Verify Application record updated to APPLIED
    const app = await Application.findOne({
      opportunityId: oppEmail._id,
      applicantId: userSelf._id,
    });
    assert.ok(app);
    assert.strictEqual(app.status, 'APPLIED');
    assert.strictEqual(app.submittedBy.toString(), userSelf._id.toString());
    assert.ok(app.appliedAt);

    // Restore mocks
    cloudinaryService.downloadPdf = origDownload;
    emailService.getAccessToken = origGetToken;
    emailService.sendViaGmailApi = origSend;
  });

  it('7. Idempotency: repeated send request with same key returns existing submission without re-sending', async () => {
    if (skip()) return;

    // Grab the submission created in previous test
    const sub = await ApplicationSubmission.findOne({ applicantId: userSelf._id });
    assert.ok(sub);

    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': sub.idempotencyKey },
      body: {
        applicantId: userSelf._id.toString(),
        gmailConnectionId: connSelf._id.toString(),
        resumeId: resumeSelf._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Application for Software Engineer',
        text: 'Hello, please find my application attached.',
      },
      user: userSelf,
    };
    const res = createMockRes();

    await emailAppController.sendEmailApplication(req, res, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.data.submission.id, sub._id.toString());
    assert.ok(res.body.message.includes('Duplicate request'));
  });

  it('8. Application on behalf of friend WITHOUT delegation fails with 403', async () => {
    if (skip()) return;

    const key = `test-key-deleg-fail-${Date.now()}`;
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': key },
      body: {
        applicantId: userFriend._id.toString(),
        gmailConnectionId: connFriend._id.toString(),
        resumeId: resumeFriend._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Application for Software Engineer',
        text: 'Applying for Bob.',
      },
      user: userSelf, // Alice sending for Bob without delegation
    };
    const res = createMockRes();

    let capturedError = null;
    await emailAppController.sendEmailApplication(req, res, (err) => {
      capturedError = err;
    });

    assert.ok(capturedError);
    assert.strictEqual(capturedError.statusCode, 403);
    assert.ok(capturedError.message.includes('not granted permission'));
  });

  it('9. Application on behalf of friend WITH valid delegation succeeds', async () => {
    if (skip()) return;

    // Bob enables delegation
    const deleg = await GmailDelegation.create({
      connectionId: connFriend._id,
      ownerUserId: userFriend._id,
      groupId: group._id,
      enabled: true,
      grantedAt: new Date(),
    });

    const origDownload = cloudinaryService.downloadPdf;
    const origGetToken = emailService.getAccessToken;
    const origSend = emailService.sendViaGmailApi;

    cloudinaryService.downloadPdf = async () => ({
      buffer: samplePdfBuffer,
      contentType: 'application/pdf',
    });
    emailService.getAccessToken = async () => 'mock_access_token_bob';
    emailService.sendViaGmailApi = async () => ({ messageId: 'gmail_msg_id_bob_002' });

    const key = `test-key-deleg-success-${Date.now()}`;
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': key },
      body: {
        applicantId: userFriend._id.toString(),
        gmailConnectionId: connFriend._id.toString(),
        resumeId: resumeFriend._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Application for Software Engineer',
        text: 'Applying on behalf of Bob.',
      },
      user: userSelf,
    };
    const res = createMockRes();

    await emailAppController.sendEmailApplication(req, res, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.data.submission.status, 'SENT');
    assert.strictEqual(res.body.data.submission.submittedBy, userSelf._id.toString());
    assert.strictEqual(res.body.data.submission.applicantId, userFriend._id.toString());

    // Bob's Application record is now APPLIED
    const appBob = await Application.findOne({
      opportunityId: oppEmail._id,
      applicantId: userFriend._id,
    });
    assert.ok(appBob);
    assert.strictEqual(appBob.status, 'APPLIED');
    assert.strictEqual(appBob.submittedBy.toString(), userSelf._id.toString());

    // Clean up
    await GmailDelegation.deleteOne({ _id: deleg._id });
    cloudinaryService.downloadPdf = origDownload;
    emailService.getAccessToken = origGetToken;
    emailService.sendViaGmailApi = origSend;
  });

  it('10. Definite send failure marks submission FAILED and does NOT mark application APPLIED', async () => {
    if (skip()) return;

    // Reset Bob's application
    await Application.deleteOne({ opportunityId: oppEmail._id, applicantId: userFriend._id });

    // Enable delegation
    const deleg = await GmailDelegation.create({
      connectionId: connFriend._id,
      ownerUserId: userFriend._id,
      groupId: group._id,
      enabled: true,
      grantedAt: new Date(),
    });

    const origDownload = cloudinaryService.downloadPdf;
    const origGetToken = emailService.getAccessToken;
    const origSend = emailService.sendViaGmailApi;

    cloudinaryService.downloadPdf = async () => ({
      buffer: samplePdfBuffer,
      contentType: 'application/pdf',
    });
    emailService.getAccessToken = async () => 'mock_token';
    emailService.sendViaGmailApi = async () => {
      const err = new Error('Daily user sending quota exceeded');
      err.response = { status: 429 };
      throw err;
    };

    const key = `test-key-fail-${Date.now()}`;
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': key },
      body: {
        applicantId: userFriend._id.toString(),
        gmailConnectionId: connFriend._id.toString(),
        resumeId: resumeFriend._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Application for Software Engineer',
        text: 'Applying.',
      },
      user: userSelf,
    };
    const res = createMockRes();

    let capturedError = null;
    await emailAppController.sendEmailApplication(req, res, (err) => {
      capturedError = err;
    });

    assert.ok(capturedError);
    assert.strictEqual(capturedError.statusCode, 429);

    // Verify submission is FAILED
    const failedSub = await ApplicationSubmission.findOne({ idempotencyKey: key });
    assert.ok(failedSub);
    assert.strictEqual(failedSub.status, 'FAILED');
    assert.strictEqual(failedSub.failureCode, 'GMAIL_RATE_LIMIT');

    // Verify Application is NOT marked APPLIED
    const bobApp = await Application.findOne({
      opportunityId: oppEmail._id,
      applicantId: userFriend._id,
    });
    assert.strictEqual(bobApp?.status, 'INTERESTED');

    await GmailDelegation.deleteOne({ _id: deleg._id });
    cloudinaryService.downloadPdf = origDownload;
    emailService.getAccessToken = origGetToken;
    emailService.sendViaGmailApi = origSend;
  });

  it('11. Network timeout after send marks submission UNKNOWN (blocking automatic retry)', async () => {
    if (skip()) return;

    const origDownload = cloudinaryService.downloadPdf;
    const origGetToken = emailService.getAccessToken;
    const origSend = emailService.sendViaGmailApi;

    cloudinaryService.downloadPdf = async () => ({
      buffer: samplePdfBuffer,
      contentType: 'application/pdf',
    });
    emailService.getAccessToken = async () => 'mock_token';
    emailService.sendViaGmailApi = async () => {
      const err = new Error('Socket timed out');
      err.code = 'ETIMEDOUT';
      throw err;
    };

    const key = `test-key-timeout-${Date.now()}`;
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': key },
      body: {
        applicantId: userSelf._id.toString(),
        gmailConnectionId: connSelf._id.toString(),
        resumeId: resumeSelf._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Application for Software Engineer',
        text: 'Applying.',
      },
      user: userSelf,
    };
    const res = createMockRes();

    let capturedError = null;
    await emailAppController.sendEmailApplication(req, res, (err) => {
      capturedError = err;
    });

    assert.ok(capturedError);
    assert.strictEqual(capturedError.statusCode, 504);

    const unknownSub = await ApplicationSubmission.findOne({ idempotencyKey: key });
    assert.ok(unknownSub);
    assert.strictEqual(unknownSub.status, 'UNKNOWN');
    assert.strictEqual(unknownSub.failureCode, 'NETWORK_TIMEOUT');

    cloudinaryService.downloadPdf = origDownload;
    emailService.getAccessToken = origGetToken;
    emailService.sendViaGmailApi = origSend;
  });

  it('12. Concurrency lock: prevents two concurrent sends for same applicant and opportunity', async () => {
    if (skip()) return;

    const key1 = `test-lock-1-${Date.now()}`;
    const key2 = `test-lock-2-${Date.now()}`;

    // Create a submission in SENDING state
    const app = await Application.findOne({
      opportunityId: oppEmail._id,
      applicantId: userSelf._id,
    });

    const activeSub = await ApplicationSubmission.create({
      groupId: group._id,
      opportunityId: oppEmail._id,
      applicationId: app._id,
      applicantId: userSelf._id,
      submittedBy: userSelf._id,
      gmailConnectionId: connSelf._id,
      senderEmail: 'alice@gmail.com',
      recipientEmail: 'jobs@stripe.com',
      subject: 'Application',
      resumeId: resumeSelf._id,
      resumeFilename: 'Alice_Resume.pdf',
      idempotencyKey: key1,
      status: 'SENDING',
    });

    // Attempting to send concurrently for the same applicant and opportunity
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': key2 },
      body: {
        applicantId: userSelf._id.toString(),
        gmailConnectionId: connSelf._id.toString(),
        resumeId: resumeSelf._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Concurrent send attempt',
        text: 'Applying.',
      },
      user: userSelf,
    };
    const res = createMockRes();

    let capturedError = null;
    await emailAppController.sendEmailApplication(req, res, (err) => {
      capturedError = err;
    });

    assert.ok(capturedError);
    assert.strictEqual(capturedError.statusCode, 409, 'Must reject with 409 Conflict');
    assert.ok(capturedError.message.includes('already being sent'));

    // Clean up
    await ApplicationSubmission.deleteOne({ _id: activeSub._id });
  });

  it('13. getSubmissions: privacy enforcement – unauthorized group members see redacted submission details', async () => {
    if (skip()) return;

    // Alice is applicant, Alice is submitter.
    // Charlie is another member in the group.
    const memCharlie = await Membership.create({
      userId: userOther._id,
      groupId: group._id,
      role: 'member',
      status: 'active',
    });

    // 1. Alice requests submissions (she is the applicant)
    const reqAlice = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      user: userSelf,
    };
    const resAlice = createMockRes();
    await emailAppController.getSubmissions(reqAlice, resAlice, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(resAlice.statusCode, 200);
    const aliceSub = resAlice.body.data.submissions.find(
      (s) => s.applicantId === userSelf._id.toString() && s.status === 'SENT'
    );
    assert.ok(aliceSub);
    assert.ok(aliceSub.recipientEmail, 'Authorized applicant must see recipient');
    assert.ok(aliceSub.subject, 'Authorized applicant must see subject');
    assert.ok(aliceSub.resumeFilename, 'Authorized applicant must see resumeFilename');

    // 2. Charlie requests submissions (Charlie is a peer member, NOT applicant or submitter)
    const reqCharlie = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      user: userOther,
    };
    const resCharlie = createMockRes();
    await emailAppController.getSubmissions(reqCharlie, resCharlie, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(resCharlie.statusCode, 200);
    const charlieSub = resCharlie.body.data.submissions.find(
      (s) => s.applicantId === userSelf._id.toString() && s.status === 'SENT'
    );
    assert.ok(charlieSub);
    assert.strictEqual(charlieSub.recipientEmail, undefined, 'Private recipient must NOT be exposed to peer');
    assert.strictEqual(charlieSub.subject, undefined, 'Private subject must NOT be exposed to peer');
    assert.strictEqual(charlieSub.resumeFilename, undefined, 'Private resume must NOT be exposed to peer');
    assert.ok(charlieSub.applicantName, 'Peer sees applicant name');
    assert.ok(charlieSub.status, 'Peer sees status');

    await Membership.deleteOne({ _id: memCharlie._id });
  });

  it('14. getMyApplications: enriches applications with latestSubmission details for the applicant', async () => {
    if (skip()) return;

    const req = {
      user: userSelf,
    };
    const res = createMockRes();

    await appController.getMyApplications(req, res, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(res.statusCode, 200);
    const myApp = res.body.data.applications.find(
      (a) => a.opportunityId.toString() === oppEmail._id.toString()
    );
    assert.ok(myApp, 'Should find application for oppEmail');
    assert.ok(myApp.latestSubmission, 'Should have latestSubmission');
    assert.ok(myApp.latestSubmission.status, 'Should have submission status');
  });

  it('15. Reauthorization handling: token expiration/revocation marks connection as REAUTH_REQUIRED and fails', async () => {
    if (skip()) return;

    const origDownload = cloudinaryService.downloadPdf;
    const origGetToken = emailService.getAccessToken;

    cloudinaryService.downloadPdf = async () => ({
      buffer: samplePdfBuffer,
      contentType: 'application/pdf',
    });
    // Simulate expired/revoked refresh token
    emailService.getAccessToken = async () => {
      throw new Error('invalid_grant: Token has been expired or revoked.');
    };

    const key = `test-key-reauth-${Date.now()}`;
    const req = {
      params: { groupId: group._id.toString(), opportunityId: oppEmail._id.toString() },
      headers: { 'idempotency-key': key },
      body: {
        applicantId: userSelf._id.toString(),
        gmailConnectionId: connSelf._id.toString(),
        resumeId: resumeSelf._id.toString(),
        recipientEmail: 'jobs@stripe.com',
        subject: 'Application',
        text: 'Applying.',
      },
      user: userSelf,
    };
    const res = createMockRes();

    let capturedError = null;
    await emailAppController.sendEmailApplication(req, res, (err) => {
      capturedError = err;
    });

    assert.ok(capturedError);
    assert.strictEqual(capturedError.statusCode, 403);
    assert.ok(capturedError.message.includes('expired or been revoked'));

    // Check that GmailConnection was transitioned to REAUTH_REQUIRED
    const updatedConn = await GmailConnection.findById(connSelf._id);
    assert.strictEqual(updatedConn.status, 'REAUTH_REQUIRED');

    // Check submission was marked FAILED with AUTH_EXPIRED
    const failedSub = await ApplicationSubmission.findOne({ idempotencyKey: key });
    assert.ok(failedSub);
    assert.strictEqual(failedSub.status, 'FAILED');
    assert.strictEqual(failedSub.failureCode, 'AUTH_EXPIRED');

    // Restore conn status and mocks
    await GmailConnection.updateOne({ _id: connSelf._id }, { $set: { status: 'CONNECTED' } });
    cloudinaryService.downloadPdf = origDownload;
    emailService.getAccessToken = origGetToken;
  });
});
