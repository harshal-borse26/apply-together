/**
 * Authenticated encryption helpers using AES-256-GCM.
 *
 * All Gmail refresh tokens and temporary PKCE verifiers are encrypted at rest
 * with this module. The key is loaded once on first import and validated.
 */
import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12; // 96-bit IV recommended for GCM
const TAG_BYTES = 16;
const ENCRYPTION_VERSION = 1;

let _encryptionKey = null;

/**
 * Returns the validated 32-byte Buffer key from GOOGLE_TOKEN_ENCRYPTION_KEY.
 * Throws if the key is missing or malformed so callers can return 503.
 */
export const getEncryptionKey = () => {
  if (_encryptionKey) return _encryptionKey;

  const hex = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
  if (!hex) {
    throw new Error('GOOGLE_TOKEN_ENCRYPTION_KEY environment variable is not set');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(
      'GOOGLE_TOKEN_ENCRYPTION_KEY must be exactly 64 hexadecimal characters (32 bytes)'
    );
  }

  _encryptionKey = Buffer.from(hex, 'hex');
  return _encryptionKey;
};

/**
 * Encrypts plaintext with AES-256-GCM.
 * @param {string} plaintext
 * @returns {{ ciphertext: string, iv: string, authTag: string, version: number }}
 */
export const encrypt = (plaintext) => {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    version: ENCRYPTION_VERSION,
  };
};

/**
 * Decrypts a ciphertext produced by encrypt().
 * @param {{ ciphertext: string, iv: string, authTag: string }} params
 * @returns {string} Decrypted plaintext
 */
export const decrypt = ({ ciphertext, iv, authTag }) => {
  const key = getEncryptionKey();
  const ivBuf = Buffer.from(iv, 'base64');
  const authTagBuf = Buffer.from(authTag, 'base64');
  const ciphertextBuf = Buffer.from(ciphertext, 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, ivBuf);
  decipher.setAuthTag(authTagBuf);

  const decrypted = Buffer.concat([decipher.update(ciphertextBuf), decipher.final()]);
  return decrypted.toString('utf8');
};

/**
 * Returns a SHA-256 hex hash of the input string.
 * Used for storing hashed state / nonce values.
 */
export const sha256Hex = (input) =>
  crypto.createHash('sha256').update(input, 'utf8').digest('hex');

/**
 * Returns a cryptographically random URL-safe base64 string.
 * @param {number} byteLength Number of random bytes (default 32)
 */
export const randomUrlSafe = (byteLength = 32) =>
  crypto.randomBytes(byteLength).toString('base64url');
