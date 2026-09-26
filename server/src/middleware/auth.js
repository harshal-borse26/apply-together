import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/token.js';

export const requireAuth = async (req, _res, next) => {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token) {
      throw new ApiError(401, 'Authentication required. Please log in.');
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new ApiError(401, 'Invalid or expired session. Please log in again.');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      throw new ApiError(401, 'Session no longer valid. Please log in again.');
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export default requireAuth;
