const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { generateOtp, hashOtp, compareOtp } = require('../utils/otp');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/mailService');
const { BCRYPT_ROUNDS, OTP_EXPIRY_MINUTES, OTP_MAX_ATTEMPTS } = require('../config/constants');

const REFRESH_COOKIE = 'refreshToken';
const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const SIGNUP_PURPOSE = 'signup';

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function cookieOptions() {
  const prod = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: REFRESH_MS,
  };
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerified,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

async function issueTokens(res, userId) {
  const tokenId = crypto.randomUUID();
  const refreshToken = signRefreshToken(userId, tokenId);
  await prisma.refreshToken.create({
    data: {
      id: tokenId,
      userId,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_MS),
    },
  });
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions());
  return signAccessToken(userId);
}

const signup = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.emailVerified) {
    throw new ApiError(409, 'An account with this email already exists', 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  if (existing) {
    await prisma.user.update({ where: { email }, data: { name, passwordHash } });
  } else {
    await prisma.user.create({ data: { name, email, passwordHash } });
  }

  const code = generateOtp();
  const codeHash = await hashOtp(code);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  await prisma.otp.upsert({
    where: { email_purpose: { email, purpose: SIGNUP_PURPOSE } },
    create: { email, purpose: SIGNUP_PURPOSE, codeHash, expiresAt },
    update: { codeHash, expiresAt, attempts: 0 },
  });

  await sendVerificationEmail(email, code);
  res.status(201).json({ message: 'OTP sent' });
});

const verifySignup = asyncHandler(async (req, res) => {
  const { email, code } = req.body;

  const otp = await prisma.otp.findUnique({
    where: { email_purpose: { email, purpose: SIGNUP_PURPOSE } },
  });
  if (!otp) throw new ApiError(400, 'Invalid or expired code', 'INVALID_OTP');

  if (otp.expiresAt < new Date()) {
    await prisma.otp.delete({ where: { id: otp.id } });
    throw new ApiError(400, 'Invalid or expired code', 'INVALID_OTP');
  }
  // Count the attempt before comparing, so parallel guesses cannot skip the limit
  const counted = await prisma.otp.updateMany({
    where: { id: otp.id, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (!counted.count) {
    throw new ApiError(429, 'Too many attempts. Request a new code.', 'OTP_ATTEMPTS_EXCEEDED');
  }
  if (!(await compareOtp(code, otp.codeHash))) {
    throw new ApiError(400, 'Invalid or expired code', 'INVALID_OTP');
  }

  const user = await prisma.user.update({
    where: { email },
    data: { emailVerified: true, lastLoginAt: new Date() },
  });
  await prisma.otp.delete({ where: { id: otp.id } });

  const accessToken = await issueTokens(res, user.id);
  res.json({ accessToken, user: publicUser(user) });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !valid) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }
  if (!user.emailVerified) {
    throw new ApiError(403, 'Please verify your email first', 'EMAIL_NOT_VERIFIED');
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  const accessToken = await issueTokens(res, user.id);
  res.json({ accessToken, user: publicUser(updated) });
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE] || req.body?.refreshToken;
  if (!token) throw new ApiError(401, 'Refresh token missing', 'UNAUTHORIZED');

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token', 'INVALID_TOKEN');
  }

  const stored = await prisma.refreshToken.findUnique({ where: { id: payload.jti } });
  if (!stored || stored.tokenHash !== sha256(token) || stored.revokedAt || stored.expiresAt < new Date()) {
    throw new ApiError(401, 'Invalid or expired refresh token', 'INVALID_TOKEN');
  }

  const user = await prisma.user.findUnique({ where: { id: stored.userId } });
  if (!user) throw new ApiError(401, 'User no longer exists', 'UNAUTHORIZED');

  await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
  const accessToken = await issueTokens(res, user.id);
  res.json({ accessToken, user: publicUser(user) });
});

const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE] || req.body?.refreshToken;
  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      await prisma.refreshToken.updateMany({
        where: { id: payload.jti, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } catch (err) {
      // token already invalid; nothing to revoke
    }
  }
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.json({ message: 'Logged out' });
});

const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

const RESET_PURPOSE = 'reset';
const invalidCode = () => new ApiError(400, 'Invalid or expired code', 'INVALID_OTP');

// Count the attempt before comparing, so parallel guesses cannot skip the limit
async function checkResetCode(email, code) {
  const otp = await prisma.otp.findUnique({
    where: { email_purpose: { email, purpose: RESET_PURPOSE } },
  });
  if (!otp || otp.expiresAt < new Date()) throw invalidCode();

  const counted = await prisma.otp.updateMany({
    where: { id: otp.id, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (!counted.count) {
    throw new ApiError(429, 'Too many attempts. Request a new code.', 'OTP_ATTEMPTS_EXCEEDED');
  }
  if (!(await compareOtp(code, otp.codeHash))) throw invalidCode();

  await prisma.otp.update({ where: { id: otp.id }, data: { attempts: { decrement: 1 } } });
  return otp;
}

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });

  const last = await prisma.otp.findUnique({
    where: { email_purpose: { email, purpose: RESET_PURPOSE } },
  });
  const tooSoon = last && Date.now() - (last.expiresAt.getTime() - OTP_EXPIRY_MINUTES * 60 * 1000) < 55 * 1000;

  if (user && user.emailVerified && !tooSoon) {
    const code = generateOtp();
    const codeHash = await hashOtp(code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    await prisma.otp.upsert({
      where: { email_purpose: { email, purpose: RESET_PURPOSE } },
      create: { email, purpose: RESET_PURPOSE, codeHash, expiresAt },
      update: { codeHash, expiresAt, attempts: 0 },
    });
    await sendPasswordResetEmail(email, code);
  }

  // Same reply either way, so nobody can find out which emails are registered
  res.json({ message: 'If that email is registered, a code has been sent' });
});

const verifyResetCode = asyncHandler(async (req, res) => {
  await checkResetCode(req.body.email, req.body.code);
  res.json({ message: 'Code verified' });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { email, code, password } = req.body;
  const otp = await checkResetCode(email, code);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.otp.delete({ where: { id: otp.id } });
    const user = await tx.user.update({ where: { email }, data: { passwordHash } });
    await tx.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  res.json({ message: 'Password updated' });
});

module.exports = {
  signup, verifySignup, login, refresh, logout, me,
  forgotPassword, verifyResetCode, resetPassword,
};
