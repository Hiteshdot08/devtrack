const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

function limitedResponse(message) {
  return {
    error: { code: 'RATE_LIMITED', message },
  };
}

function emailKey(req) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  return `${ipKeyGenerator(req.ip)}:${email}`;
}

const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: emailKey,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: limitedResponse('Too many OTP requests. Try again in an hour.'),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: emailKey,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: limitedResponse('Too many login attempts. Try again in 15 minutes.'),
});

const inviteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => (req.user ? req.user.id : ipKeyGenerator(req.ip)),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: limitedResponse('Too many invites. Try again in an hour.'),
});

module.exports = { otpLimiter, loginLimiter, inviteLimiter };
