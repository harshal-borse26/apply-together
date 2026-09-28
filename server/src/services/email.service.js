/**
 * Email service – Phase 8
 *
 * Responsible for:
 *   1. Building RFC-compliant MIME messages using Nodemailer MailComposer
 *   2. Sending them through the Gmail API (users.messages.send)
 *   3. Obtaining access tokens via the existing encrypted refresh tokens
 *
 * Security properties:
 *   - Refresh tokens are decrypted only in-memory and never logged.
 *   - Access tokens are short-lived and never stored in the database.
 *   - The MIME message is built and sent entirely server-side.
 *   - No attachment URL or token is ever exposed to the client.
 */
import { google } from 'googleapis';
import nodemailer from 'nodemailer';
import MailComposer from 'nodemailer/lib/mail-composer';
import { createOAuthClient } from '../config/google.js';
import { decrypt } from '../utils/crypto.js';

/**
 * Build a Base64URL-encoded RFC-compliant MIME message.
 * Supports dual HTML and plain-text alternatives, To/Cc/Bcc recipients,
 * and multiple attachments (resumes and staged files).
 *
 * @param {{
 *   from: string,
 *   to: string | string[],
 *   cc?: string | string[],
 *   bcc?: string | string[],
 *   subject: string,
 *   text: string,
 *   html?: string,
 *   attachments?: Array<{ filename: string, content: Buffer, contentType?: string }>,
 *   pdfBuffer?: Buffer,
 *   pdfFilename?: string
 * }} opts
 * @returns {Promise<string>} Base64URL-encoded raw MIME message
 */
export const buildMimeMessage = async ({
  from,
  to,
  cc,
  bcc,
  subject,
  text,
  html,
  attachments = [],
  pdfBuffer,
  pdfFilename,
}) => {
  const allAttachments = [...(attachments || [])];
  if (pdfBuffer && pdfFilename) {
    allAttachments.push({
      filename: pdfFilename,
      content: pdfBuffer,
      contentType: 'application/pdf',
    });
  }

  const formatRecipients = (r) => {
    if (!r) return undefined;
    if (Array.isArray(r)) {
      const filtered = r.map((e) => String(e).trim()).filter(Boolean);
      return filtered.length > 0 ? filtered : undefined;
    }
    const trimmed = String(r).trim();
    return trimmed.length > 0 ? trimmed : undefined;
  };

  const mailOptions = {
    from,
    to: formatRecipients(to),
    subject,
    text: text || '',
  };

  const formattedCc = formatRecipients(cc);
  if (formattedCc) {
    mailOptions.cc = formattedCc;
  }

  const formattedBcc = formatRecipients(bcc);
  if (formattedBcc) {
    mailOptions.bcc = formattedBcc;
  }

  if (html) {
    mailOptions.html = html;
  }

  if (allAttachments.length > 0) {
    mailOptions.attachments = allAttachments;
  }

  const mail = new MailComposer(mailOptions);
  const node = mail.compile();
  if (formattedBcc) {
    node.keepBcc = true;
  }

  const message = await node.build();

  // Gmail API expects base64url encoding (no padding, URL-safe characters).
  return Buffer.from(message).toString('base64url');
};

/**
 * Obtain a fresh access token from the stored encrypted refresh token.
 *
 * @param {{ encryptedRefreshToken: string, tokenIv: string, tokenAuthTag: string }} tokenFields
 * @returns {Promise<string>} A short-lived access token
 * @throws {Error} If token refresh fails (e.g. revoked, expired)
 */
export const getAccessToken = async (tokenFields) => {
  const refreshToken = decrypt({
    ciphertext: tokenFields.encryptedRefreshToken,
    iv: tokenFields.tokenIv,
    authTag: tokenFields.tokenAuthTag,
  });

  const oauthClient = createOAuthClient();
  oauthClient.setCredentials({ refresh_token: refreshToken });

  const { token } = await oauthClient.getAccessToken();
  if (!token) {
    throw new Error('Google OAuth returned no access token');
  }
  return token;
};

/**
 * Send a raw MIME message through the Gmail API.
 *
 * @param {{ accessToken: string, raw: string }} opts
 * @returns {Promise<{ messageId: string }>}
 */
export const sendViaGmailApi = async ({ accessToken, raw }) => {
  const oauthClient = createOAuthClient();
  oauthClient.setCredentials({ access_token: accessToken });

  const gmail = google.gmail({ version: 'v1', auth: oauthClient });

  const response = await gmail.users.messages.send({
    userId: 'me',
    requestBody: { raw },
  });

  const messageId = response?.data?.id || null;
  return { messageId };
};

export const emailService = {
  buildMimeMessage,
  getAccessToken,
  sendViaGmailApi,
};

export default emailService;
