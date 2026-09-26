import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
  signAuthToken,
} from '../utils/token.js';

const BCRYPT_ROUNDS = 10;

const normalizeEmail = (email) => String(email).trim().toLowerCase();

export const register = async (req, res, next) => {
  try {
    const { name, password } = req.body;
    const email = normalizeEmail(req.body.email);

    const existingUser = await User.findOne({ email }).select('_id').lean();
    if (existingUser) {
      throw new ApiError(409, 'An account with this email already exists', [
        { path: 'email', message: 'Email is already registered' },
      ]);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const user = await User.create({
      name,
      email,
      passwordHash,
      groupId: null,
      role: 'member',
    });

    return sendSuccess(res, {
      status: 201,
      message: 'Account created successfully',
      data: { user: user.toSafeObject() },
    });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    const isValidPassword = user
      ? await bcrypt.compare(password, user.passwordHash)
      : false;

    if (!user || !isValidPassword) {
      throw new ApiError(401, 'Invalid email or password', [
        { path: 'email', message: 'Invalid email or password' },
      ]);
    }

    const token = signAuthToken(user._id);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    return sendSuccess(res, {
      message: 'Logged in successfully',
      data: { user: user.toSafeObject() },
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
    return sendSuccess(res, { message: 'Logged out successfully', data: {} });
  } catch (error) {
    return next(error);
  }
};

export const me = async (req, res, next) => {
  try {
    return sendSuccess(res, {
      message: 'Authenticated user fetched',
      data: { user: req.user.toSafeObject() },
    });
  } catch (error) {
    return next(error);
  }
};
