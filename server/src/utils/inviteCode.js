import crypto from 'node:crypto';

export const INVITE_CODE_LENGTH = 8;

// 32 unambiguous characters (no 0/O/1/I). 256 % 32 === 0, so byte-to-index
// mapping with crypto.randomBytes is bias-free and cryptographically secure.
export const INVITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const INVITE_CODE_PATTERN = new RegExp(`^[${INVITE_CODE_ALPHABET}]{${INVITE_CODE_LENGTH}}$`);

export const isValidInviteCode = (code) => INVITE_CODE_PATTERN.test(code);

export const generateInviteCode = (length = INVITE_CODE_LENGTH) => {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += INVITE_CODE_ALPHABET[bytes[i] % INVITE_CODE_ALPHABET.length];
  }
  return code;
};

export default generateInviteCode;
