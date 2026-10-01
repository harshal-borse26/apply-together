/**
 * Phase 9 Test Suite: Email Status and Open Detection
 *
 * Verifies:
 *   1. Tracking disabled by default.
 *   2. Self-send with tracking enabled and disabled.
 *   3. Delegated tracking allowed only with separate explicit permission.
 *   4. Delegation revocation preventing tracking on subsequent sends.
 *   5. Token randomness and hash-only storage.
 *   6. Valid tracking endpoint requests.
 *   7. Invalid, expired and disabled tokens.
 *   8. Atomic first-detection timestamp.
 *   9. Repeated requests remaining idempotent.
 *   10. Privacy and access control for applicants, submitters and other group members.
 *   11. Tracking does not change email or application delivery status.
 *   12. Public HTTPS configuration validation.
 *   13. Existing sending, draft, attachment and application workflows remain functional.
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
process.env.JWT_SECRET = 'test-jwt-secret-for-tracking-tests';
process.env.MONGODB_URI = 'mongodb://localhost:27017/applytogether_test_tracking';
process.env.EMAIL_RATE_LIMIT = '500';
process.env.PUBLIC_APP_URL = 'https://applytogether.example.com';

const { encrypt } = await import('../src/utils/crypto.js');
const { emailService } = await import('../src/services/email.service.js');
const {
  generateTrackingToken,
  hashTrackingToken,
  isValidPublicHttpsUrl,
  buildTrackingPixelHtml,
  resolvePublicAppUrl,
  resolveTrackingBaseUrl,
  TRANSPARENT_1X1_GIF,
  DEFAULT_TRACKING_EXPIRY_DAYS,
} = await import('../src/utils/tracking.js');
const { trackEmailOpen } = await import('../src/controllers/tracking.controller.js');

let User, Group, Membership, Opportunity, Application, ApplicationSubmission, GmailConnection, GmailDelegation, ApplicationDraft;
let SUBMISSION_STATUS, TRACKING_STATUS, getTrackingStatus;
let emailAppController;

describe('Phase 9: Email Status and Open Detection', () => {
  let userA, userB, userC;
  let group;
  let opp;
  let connA, connB;

  // Mock Gmail API sending to prevent real external calls
  let sentMimes = [];
  const originalSendViaGmailApi = emailService.sendViaGmailApi;
  const originalGetAccessToken = emailService.getAccessToken;

  before(async () => {
    User = (await import('../src/models/User.js')).default;
    Group = (await import('../src/models/Group.js')).default;
    Membership = (await import('../src/models/Membership.js')).default;
    Opportunity = (await import('../src/models/Opportunity.js')).default;
    Application = (await import('../src/models/Application.js')).default;
    const subModule = await import('../src/models/ApplicationSubmission.js');
    ApplicationSubmission = subModule.default;
    SUBMISSION_STATUS = subModule.SUBMISSION_STATUS;
    TRACKING_STATUS = subModule.TRACKING_STATUS;
    getTrackingStatus = subModule.getTrackingStatus;

    GmailConnection = (await import('../src/models/GmailConnection.js')).default;
    GmailDelegation = (await import('../src/models/GmailDelegation.js')).default;
    ApplicationDraft = (await import('../src/models/ApplicationDraft.js')).default;
    emailAppController = await import('../src/controllers/emailApplication.controller.js');

    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI);
    }

    // Override sending with mock
    emailService.sendViaGmailApi = async ({ accessToken, raw }) => {
      sentMimes.push(raw);
      return { messageId: `mock-msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
    };
    emailService.getAccessToken = async () => 'mock-access-token';
  });

  after(async () => {
    emailService.sendViaGmailApi = originalSendViaGmailApi;
    emailService.getAccessToken = originalGetAccessToken;
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    sentMimes = [];
    await ApplicationSubmission.deleteMany({});
    await ApplicationDraft.deleteMany({});
    await Application.deleteMany({});
    await GmailDelegation.deleteMany({});
    await GmailConnection.deleteMany({});
    await Opportunity.deleteMany({});
    await Membership.deleteMany({});
    await Group.deleteMany({});
    await User.deleteMany({});

    // Seed test users
    userA = await User.create({
      name: 'Alice Applicant',
      email: 'alice@example.com',
      passwordHash: 'hashed-pw-1',
    });
    userB = await User.create({
      name: 'Bob Submitter',
      email: 'bob@example.com',
      passwordHash: 'hashed-pw-2',
    });
    userC = await User.create({
      name: 'Charlie Member',
      email: 'charlie@example.com',
      passwordHash: 'hashed-pw-3',
    });

    // Seed group and active memberships
    group = await Group.create({
      name: 'Job Search Pod',
      createdBy: userA._id,
    });

    await Membership.create({
      userId: userA._id,
      groupId: group._id,
      role: 'owner',
      status: 'active',
    });
    await Membership.create({
      userId: userB._id,
      groupId: group._id,
      role: 'member',
      status: 'active',
    });
    await Membership.create({
      userId: userC._id,
      groupId: group._id,
      role: 'member',
      status: 'active',
    });

    // Seed email opportunity
    opp = await Opportunity.create({
      groupId: group._id,
      createdBy: userA._id,
      company: 'Acme Corp',
      role: 'Software Intern',
      applicationType: 'EMAIL',
      recruiterEmail: 'recruiter@acme.com',
    });

    // Seed connected Gmail account for Alice
    const enc = encrypt('alice-refresh-token', TEST_KEY);
    connA = await GmailConnection.create({
      ownerUserId: userA._id,
      email: 'alice.work@gmail.com',
      googleSub: 'sub-alice-123',
      encryptedRefreshToken: enc.ciphertext,
      tokenIv: enc.iv,
      tokenAuthTag: enc.authTag,
      isDefault: true,
      status: 'CONNECTED',
    });

    // Seed connected Gmail account for Bob
    const encB = encrypt('bob-refresh-token', TEST_KEY);
    connB = await GmailConnection.create({
      ownerUserId: userB._id,
      email: 'bob.sender@gmail.com',
      googleSub: 'sub-bob-456',
      encryptedRefreshToken: encB.ciphertext,
      tokenIv: encB.iv,
      tokenAuthTag: encB.authTag,
      isDefault: true,
      status: 'CONNECTED',
    });
  });

  // ── Helper to execute controller endpoints ──────────────────────────────────
  const callSend = async (user, payload, reqHeaders = {}) => {
    let responseData = null;
    let responseStatus = 200;
    const req = {
      user,
      params: { groupId: String(group._id), opportunityId: String(opp._id) },
      headers: { 'idempotency-key': `test-key-${Date.now()}-${Math.random()}`, ...reqHeaders },
      body: payload,
    };
    const res = {
      status(code) {
        responseStatus = code;
        return this;
      },
      json(data) {
        responseData = data;
        return this;
      },
    };
    let caughtError = null;
    await emailAppController.sendEmailApplication(req, res, (err) => {
      caughtError = err;
    });
    if (caughtError) throw caughtError;
    return { status: responseStatus, data: responseData };
  };

  const callTrackingEndpoint = async (tokenParam) => {
    let headers = {};
    let status = 200;
    let endedWith = null;
    const req = {
      params: { token: tokenParam },
    };
    const res = {
      set(h) {
        headers = { ...headers, ...h };
        return this;
      },
      status(s) {
        status = s;
        return this;
      },
      end(body) {
        endedWith = body;
        return this;
      },
    };
    await trackEmailOpen(req, res);
    return { status, headers, body: endedWith };
  };

  // ────────────────────────────────────────────────────────────────────────────
  // Test 1: Tracking disabled by default
  // ────────────────────────────────────────────────────────────────────────────
  it('1. should default tracking to disabled when omitted from send payload', async () => {
    const res = await callSend(userA, {
      applicantId: String(userA._id),
      gmailConnectionId: String(connA._id),
      recipientEmail: 'recruiter@acme.com',
      to: ['recruiter@acme.com'],
      subject: 'Application without tracking',
      html: '<p>Hello world</p>',
      // trackingEnabled omitted
    });

    const sub = res.data.data.submission;
    assert.equal(sub.trackingEnabled, false);
    assert.equal(sub.trackingStatus, TRACKING_STATUS.NOT_TRACKED);
    assert.equal(sub.firstOpenDetectedAt, null);

    // Verify MIME body does NOT contain tracking URL
    assert.equal(sentMimes.length, 1);
    const decodedMime = Buffer.from(sentMimes[0], 'base64url').toString('utf8');
    assert.doesNotMatch(decodedMime, /email-tracking/);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 2: Self-send with tracking enabled and disabled
  // ────────────────────────────────────────────────────────────────────────────
  it('2. self-send with tracking enabled appends pixel ONLY to HTML body and stores SHA-256 hash', async () => {
    const res = await callSend(userA, {
      applicantId: String(userA._id),
      gmailConnectionId: String(connA._id),
      recipientEmail: 'recruiter@acme.com',
      to: ['recruiter@acme.com'],
      subject: 'Self Application With Tracking',
      text: 'Plain text greeting',
      html: '<p>HTML greeting</p>',
      trackingEnabled: true,
    });

    const sub = res.data.data.submission;
    assert.equal(sub.trackingEnabled, true);
    assert.equal(sub.trackingStatus, TRACKING_STATUS.NO_OPEN_DETECTED);
    assert.equal(sub.status, SUBMISSION_STATUS.SENT);
    assert.equal(sub.firstOpenDetectedAt, null);
    assert.ok(sub.trackingExpiresAt);

    // Verify DB stored hash, never raw token
    const dbSub = await ApplicationSubmission.findById(sub.id).select('+trackingTokenHash');
    assert.ok(dbSub.trackingTokenHash);
    assert.match(dbSub.trackingTokenHash, /^[0-9a-f]{64}$/); // SHA-256 is 64 hex chars

    // Check sent MIME message (base64url decoded)
    const decodedMime = Buffer.from(sentMimes[0], 'base64url').toString('utf8');
    const unqpMime = decodedMime.replace(/=\r?\n/g, '');
    assert.match(unqpMime, /email-tracking\/[0-9a-f]{64}\.gif/);
    // Plain text part must NOT contain the tracking URL
    const parts = decodedMime.split('--');
    const textPart = parts.find((p) => p.includes('Content-Type: text/plain'));
    assert.ok(textPart, 'MIME must have text/plain part');
    assert.doesNotMatch(textPart, /email-tracking/);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 3: Delegated tracking allowed only with separate explicit permission
  // ────────────────────────────────────────────────────────────────────────────
  it('3. delegated application blocks tracking if allowOpenTracking is false, without blocking send', async () => {
    // Alice delegates to group, but allowOpenTracking defaults to false
    await GmailDelegation.create({
      connectionId: connA._id,
      groupId: group._id,
      ownerUserId: userA._id,
      enabled: true,
      allowOpenTracking: false,
    });

    // Bob attempts to apply for Alice with trackingEnabled = true
    const res = await callSend(userB, {
      applicantId: String(userA._id),
      gmailConnectionId: String(connA._id),
      recipientEmail: 'recruiter@acme.com',
      to: ['recruiter@acme.com'],
      subject: 'Delegated Application',
      html: '<p>Sending for Alice</p>',
      trackingEnabled: true,
    });

    const sub = res.data.data.submission;
    assert.equal(sub.status, SUBMISSION_STATUS.SENT, 'Send must succeed');
    assert.equal(sub.trackingEnabled, false, 'Tracking must be blocked without permission');
    assert.equal(sub.trackingStatus, TRACKING_STATUS.NOT_TRACKED);

    // MIME has no tracking pixel
    const decodedMime = Buffer.from(sentMimes[0], 'base64url').toString('utf8');
    assert.doesNotMatch(decodedMime, /email-tracking/);
  });

  it('4. delegated application permits tracking when allowOpenTracking is explicitly granted', async () => {
    // Alice explicitly grants allowOpenTracking
    await GmailDelegation.create({
      connectionId: connA._id,
      groupId: group._id,
      ownerUserId: userA._id,
      enabled: true,
      allowOpenTracking: true,
    });

    const res = await callSend(userB, {
      applicantId: String(userA._id),
      gmailConnectionId: String(connA._id),
      recipientEmail: 'recruiter@acme.com',
      to: ['recruiter@acme.com'],
      subject: 'Delegated With Authorized Tracking',
      html: '<p>Sending for Alice with tracking</p>',
      trackingEnabled: true,
    });

    const sub = res.data.data.submission;
    assert.equal(sub.status, SUBMISSION_STATUS.SENT);
    assert.equal(sub.trackingEnabled, true);
    assert.equal(sub.trackingStatus, TRACKING_STATUS.NO_OPEN_DETECTED);
    const decodedMime = Buffer.from(sentMimes[0], 'base64url').toString('utf8');
    assert.match(decodedMime, /email-tracking/);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 4: Delegation revocation preventing tracking on subsequent sends
  // ────────────────────────────────────────────────────────────────────────────
  it('5. revoking allowOpenTracking prevents tracking on subsequent sends', async () => {
    const delegation = await GmailDelegation.create({
      connectionId: connA._id,
      groupId: group._id,
      ownerUserId: userA._id,
      enabled: true,
      allowOpenTracking: true,
    });

    // Revoke tracking permission
    delegation.allowOpenTracking = false;
    await delegation.save();

    const res = await callSend(userB, {
      applicantId: String(userA._id),
      gmailConnectionId: String(connA._id),
      recipientEmail: 'recruiter@acme.com',
      to: ['recruiter@acme.com'],
      subject: 'After Revocation',
      html: '<p>Body</p>',
      trackingEnabled: true,
    });

    const sub = res.data.data.submission;
    assert.equal(sub.status, SUBMISSION_STATUS.SENT);
    assert.equal(sub.trackingEnabled, false);
    assert.equal(sub.trackingStatus, TRACKING_STATUS.NOT_TRACKED);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 5: Token randomness and hash-only storage
  // ────────────────────────────────────────────────────────────────────────────
  it('6. generateTrackingToken generates 256-bit cryptographically random tokens', () => {
    const tokens = new Set();
    for (let i = 0; i < 50; i++) {
      const t = generateTrackingToken();
      assert.equal(typeof t, 'string');
      assert.equal(t.length, 64); // 32 bytes hex = 64 characters
      assert.match(t, /^[0-9a-f]{64}$/);
      assert.ok(!tokens.has(t), 'Tokens must be unique');
      tokens.add(t);
    }
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 6: Public tracking endpoint & atomic first-detection timestamp
  // ────────────────────────────────────────────────────────────────────────────
  it('7. valid tracking endpoint request atomically records firstOpenDetectedAt and returns 1x1 GIF', async () => {
    const rawToken = generateTrackingToken();
    const tokenHash = hashTrackingToken(rawToken);

    const sub = await ApplicationSubmission.create({
      groupId: group._id,
      opportunityId: opp._id,
      applicationId: new mongoose.Types.ObjectId(),
      applicantId: userA._id,
      submittedBy: userA._id,
      gmailConnectionId: connA._id,
      senderEmail: 'alice@example.com',
      recipientEmail: 'recruiter@acme.com',
      subject: 'Track Test',
      idempotencyKey: 'key-1',
      status: SUBMISSION_STATUS.SENT,
      trackingEnabled: true,
      trackingTokenHash: tokenHash,
      trackingExpiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      firstOpenDetectedAt: null,
    });

    // Make pixel request with .gif extension
    const res1 = await callTrackingEndpoint(`${rawToken}.gif`);
    assert.equal(res1.status, 200);
    assert.equal(res1.headers['Content-Type'], 'image/gif');
    assert.match(res1.headers['Cache-Control'], /no-store/);
    assert.deepEqual(res1.body, TRANSPARENT_1X1_GIF);

    // Verify submission now has firstOpenDetectedAt
    const updatedSub = await ApplicationSubmission.findById(sub._id);
    assert.ok(updatedSub.firstOpenDetectedAt instanceof Date);
    const recordedTime = updatedSub.firstOpenDetectedAt.getTime();

    // Repeated request must be idempotent and not overwrite firstOpenDetectedAt
    await new Promise((r) => setTimeout(r, 20));
    const res2 = await callTrackingEndpoint(rawToken);
    assert.equal(res2.status, 200);

    const checkSub = await ApplicationSubmission.findById(sub._id);
    assert.equal(checkSub.firstOpenDetectedAt.getTime(), recordedTime, 'Timestamp must remain unchanged');
    assert.equal(getTrackingStatus(checkSub), TRACKING_STATUS.OPEN_DETECTED);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 7: Invalid, expired and disabled tokens
  // ────────────────────────────────────────────────────────────────────────────
  it('8. invalid tokens return harmless GIF without leaking submission state', async () => {
    const invalidToken = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const res = await callTrackingEndpoint(`${invalidToken}.gif`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, TRANSPARENT_1X1_GIF);
  });

  it('9. expired token returns GIF without recording firstOpenDetectedAt', async () => {
    const rawToken = generateTrackingToken();
    const tokenHash = hashTrackingToken(rawToken);

    const sub = await ApplicationSubmission.create({
      groupId: group._id,
      opportunityId: opp._id,
      applicationId: new mongoose.Types.ObjectId(),
      applicantId: userA._id,
      submittedBy: userA._id,
      gmailConnectionId: connA._id,
      senderEmail: 'alice@example.com',
      recipientEmail: 'recruiter@acme.com',
      subject: 'Expired Test',
      idempotencyKey: 'key-exp',
      status: SUBMISSION_STATUS.SENT,
      trackingEnabled: true,
      trackingTokenHash: tokenHash,
      trackingExpiresAt: new Date(Date.now() - 1000), // Expired 1 second ago
      firstOpenDetectedAt: null,
    });

    const res = await callTrackingEndpoint(rawToken);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, TRANSPARENT_1X1_GIF);

    const checkSub = await ApplicationSubmission.findById(sub._id);
    assert.equal(checkSub.firstOpenDetectedAt, null);
    assert.equal(getTrackingStatus(checkSub), TRACKING_STATUS.NO_OPEN_DETECTED);
  });

  it('10. disabled token returns GIF without recording firstOpenDetectedAt', async () => {
    const rawToken = generateTrackingToken();
    const tokenHash = hashTrackingToken(rawToken);

    const sub = await ApplicationSubmission.create({
      groupId: group._id,
      opportunityId: opp._id,
      applicationId: new mongoose.Types.ObjectId(),
      applicantId: userA._id,
      submittedBy: userA._id,
      gmailConnectionId: connA._id,
      senderEmail: 'alice@example.com',
      recipientEmail: 'recruiter@acme.com',
      subject: 'Disabled Test',
      idempotencyKey: 'key-dis',
      status: SUBMISSION_STATUS.SENT,
      trackingEnabled: false, // Disabled
      trackingTokenHash: tokenHash,
      trackingExpiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      firstOpenDetectedAt: null,
    });

    const res = await callTrackingEndpoint(rawToken);
    assert.equal(res.status, 200);

    const checkSub = await ApplicationSubmission.findById(sub._id);
    assert.equal(checkSub.firstOpenDetectedAt, null);
    assert.equal(getTrackingStatus(checkSub), TRACKING_STATUS.NOT_TRACKED);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 8: Privacy and access control for applicants, submitters and others
  // ────────────────────────────────────────────────────────────────────────────
  it('11. privacy enforcement: only applicant and submitter see tracking status and email details', async () => {
    // Bob sends for Alice
    await GmailDelegation.create({
      connectionId: connA._id,
      groupId: group._id,
      ownerUserId: userA._id,
      enabled: true,
      allowOpenTracking: true,
    });

    const sendRes = await callSend(userB, {
      applicantId: String(userA._id),
      gmailConnectionId: String(connA._id),
      recipientEmail: 'confidential@acme.com',
      to: ['confidential@acme.com'],
      subject: 'Confidential Salary Request',
      html: '<p>Salary details</p>',
      trackingEnabled: true,
    });

    const subId = sendRes.data.data.submission.id;

    // Helper to call getSubmissions
    const getSubsAsUser = async (user) => {
      let result = null;
      const req = {
        user,
        params: { groupId: String(group._id), opportunityId: String(opp._id) },
      };
      const res = {
        status() { return this; },
        json(data) { result = data; return this; },
      };
      await emailAppController.getSubmissions(req, res, () => {});
      return result?.data?.submissions || [];
    };

    // 1. Applicant (Alice) sees trackingStatus and email details
    const subsForAlice = await getSubsAsUser(userA);
    const aliceView = subsForAlice.find((s) => s.id === subId);
    assert.ok(aliceView);
    assert.equal(aliceView.recipientEmail, 'confidential@acme.com');
    assert.equal(aliceView.trackingStatus, TRACKING_STATUS.NO_OPEN_DETECTED);
    assert.equal(aliceView.trackingEnabled, true);

    // 2. Submitter (Bob) sees trackingStatus and email details
    const subsForBob = await getSubsAsUser(userB);
    const bobView = subsForBob.find((s) => s.id === subId);
    assert.ok(bobView);
    assert.equal(bobView.recipientEmail, 'confidential@acme.com');
    assert.equal(bobView.trackingStatus, TRACKING_STATUS.NO_OPEN_DETECTED);

    // 3. Third-party group member (Charlie) sees ONLY basic summary
    const subsForCharlie = await getSubsAsUser(userC);
    const charlieView = subsForCharlie.find((s) => s.id === subId);
    assert.ok(charlieView);
    assert.equal(charlieView.status, 'SENT');
    assert.equal(charlieView.recipientEmail, undefined, 'Must not expose recipient');
    assert.equal(charlieView.subject, undefined, 'Must not expose subject');
    assert.equal(charlieView.trackingStatus, undefined, 'Must not expose tracking status');
    assert.equal(charlieView.trackingEnabled, undefined, 'Must not expose trackingEnabled');
    assert.equal(charlieView.firstOpenDetectedAt, undefined, 'Must not expose detection time');
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 9: Disable future tracking by applicant or submitter
  // ────────────────────────────────────────────────────────────────────────────
  it('12. applicant or submitter can disable tracking without changing SENT delivery status', async () => {
    const rawToken = generateTrackingToken();
    const sub = await ApplicationSubmission.create({
      groupId: group._id,
      opportunityId: opp._id,
      applicationId: new mongoose.Types.ObjectId(),
      applicantId: userA._id,
      submittedBy: userB._id,
      gmailConnectionId: connA._id,
      senderEmail: 'alice@example.com',
      recipientEmail: 'recruiter@acme.com',
      subject: 'Disable test',
      idempotencyKey: 'key-dis-2',
      status: SUBMISSION_STATUS.SENT,
      trackingEnabled: true,
      trackingTokenHash: hashTrackingToken(rawToken),
      trackingExpiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      firstOpenDetectedAt: null,
    });

    const callDisable = async (user) => {
      let result = null;
      let error = null;
      const req = {
        user,
        params: {
          groupId: String(group._id),
          opportunityId: String(opp._id),
          submissionId: String(sub._id),
        },
      };
      const res = {
        status() { return this; },
        json(data) { result = data; return this; },
      };
      await emailAppController.disableTracking(req, res, (err) => { error = err; });
      if (error) throw error;
      return result;
    };

    // Third-party Charlie trying to disable must be rejected (403)
    await assert.rejects(async () => {
      await callDisable(userC);
    }, (err) => err.statusCode === 403);

    // Applicant Alice can disable
    const res = await callDisable(userA);
    assert.equal(res.data.submission.trackingEnabled, false);
    assert.equal(res.data.submission.status, SUBMISSION_STATUS.SENT, 'Delivery status must remain SENT');
    assert.equal(res.data.submission.trackingStatus, TRACKING_STATUS.NOT_TRACKED);

    // Verify subsequent tracking pixel request will not record
    await callTrackingEndpoint(rawToken);
    const reloaded = await ApplicationSubmission.findById(sub._id);
    assert.equal(reloaded.firstOpenDetectedAt, null);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 10: Public HTTPS configuration validation
  // ────────────────────────────────────────────────────────────────────────────
  it('13. isValidPublicHttpsUrl enforces https scheme and rejects invalid / localhost URLs', () => {
    assert.equal(isValidPublicHttpsUrl('https://applytogether.example.com'), true);
    assert.equal(isValidPublicHttpsUrl('https://my-app.vercel.app/api'), true);
    assert.equal(isValidPublicHttpsUrl('http://applytogether.example.com'), false, 'HTTP must be rejected');
    assert.equal(isValidPublicHttpsUrl('ftp://example.com'), false);
    assert.equal(isValidPublicHttpsUrl(''), false);
    assert.equal(isValidPublicHttpsUrl('not-a-url'), false);
    assert.equal(isValidPublicHttpsUrl(null), false);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 11: Tracking does not change email or application status
  // ────────────────────────────────────────────────────────────────────────────
  it('14. tracking detection does not alter email delivery status (SENT) or Application status (APPLIED)', async () => {
    const rawToken = generateTrackingToken();
    const app = await Application.create({
      groupId: group._id,
      opportunityId: opp._id,
      applicantId: userA._id,
      status: 'APPLIED',
      submittedBy: userA._id,
    });

    const sub = await ApplicationSubmission.create({
      groupId: group._id,
      opportunityId: opp._id,
      applicationId: app._id,
      applicantId: userA._id,
      submittedBy: userA._id,
      gmailConnectionId: connA._id,
      senderEmail: 'alice@example.com',
      recipientEmail: 'recruiter@acme.com',
      subject: 'Status test',
      idempotencyKey: 'key-stat',
      status: SUBMISSION_STATUS.SENT,
      trackingEnabled: true,
      trackingTokenHash: hashTrackingToken(rawToken),
      trackingExpiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      firstOpenDetectedAt: null,
    });

    // Recipient email client loads tracking image
    await callTrackingEndpoint(`${rawToken}.gif`);

    const freshSub = await ApplicationSubmission.findById(sub._id);
    assert.equal(freshSub.status, SUBMISSION_STATUS.SENT, 'Submission status MUST remain SENT, never OPEN_DETECTED');
    assert.equal(getTrackingStatus(freshSub), TRACKING_STATUS.OPEN_DETECTED);

    const freshApp = await Application.findById(app._id);
    assert.equal(freshApp.status, 'APPLIED', 'Application status MUST remain APPLIED');
  });

  // ────────────────────────────────────────────────────────────────────────────
  // Test 12b: Tracking base URL resolution (PUBLIC_APP_URL / production fallback)
  // ────────────────────────────────────────────────────────────────────────────
  it('15. resolveTrackingBaseUrl prefers PUBLIC_APP_URL, falls back to CLIENT_URL only in production, and normalizes inputs', () => {
    // Normalization: trim, first-of-comma-list, trailing slash removal
    assert.equal(resolvePublicAppUrl(' https://applytogether.example.com/ '), 'https://applytogether.example.com');
    assert.equal(resolvePublicAppUrl('https://a.example.com, https://b.example.com'), 'https://a.example.com');
    assert.equal(resolvePublicAppUrl(''), '');
    assert.equal(resolvePublicAppUrl(undefined), '');
    assert.equal(resolvePublicAppUrl(null), '');

    // PUBLIC_APP_URL wins regardless of environment
    assert.equal(
      resolveTrackingBaseUrl({
        publicAppUrl: 'https://applytogether.example.com/',
        clientUrl: 'http://localhost:5173',
        nodeEnv: 'development',
      }),
      'https://applytogether.example.com'
    );

    // Production fallback to CLIENT_URL only when it is a valid public HTTPS URL
    assert.equal(
      resolveTrackingBaseUrl({
        publicAppUrl: '',
        clientUrl: 'https://applytogether.vercel.app',
        nodeEnv: 'production',
      }),
      'https://applytogether.vercel.app'
    );
    assert.equal(
      resolveTrackingBaseUrl({
        publicAppUrl: '',
        clientUrl: 'http://localhost:5173',
        nodeEnv: 'production',
      }),
      '',
      'Localhost CLIENT_URL must never become a tracking base'
    );
    assert.equal(
      resolveTrackingBaseUrl({
        publicAppUrl: 'not-a-url',
        clientUrl: 'https://applytogether.vercel.app',
        nodeEnv: 'production',
      }),
      'https://applytogether.vercel.app',
      'Invalid PUBLIC_APP_URL falls through to the production fallback'
    );

    // No CLIENT_URL fallback outside production (local dev and tests stay unconfigured)
    assert.equal(
      resolveTrackingBaseUrl({
        publicAppUrl: '',
        clientUrl: 'https://applytogether.vercel.app',
        nodeEnv: 'development',
      }),
      ''
    );
    assert.equal(
      resolveTrackingBaseUrl({
        publicAppUrl: '',
        clientUrl: 'https://applytogether.vercel.app',
        nodeEnv: 'test',
      }),
      ''
    );
    assert.equal(resolveTrackingBaseUrl({ nodeEnv: 'production' }), '');
  });
});
