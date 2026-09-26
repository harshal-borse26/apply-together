import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'applytogether_token';

const UNIT_MS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

export const durationToMs = (value, fallbackMs = 7 * 86_400_000) => {
  const raw = String(value ?? '').trim();
  const match = /^(\d+)\s*([smhd])?$/.exec(raw);
  if (!match) return fallbackMs;
  const amount = parseInt(match[1], 10);
  const unit = match[2] || 's';
  return amount * UNIT_MS[unit];
};

export const signAuthToken = (userId) =>
  jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

export const verifyAuthToken = (token) => jwt.verify(token, env.JWT_SECRET);

export const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
  maxAge: durationToMs(env.JWT_EXPIRES_IN),
});

export const getClearAuthCookieOptions = () => {
  const { maxAge, ...options } = getAuthCookieOptions();
  return options;
};
