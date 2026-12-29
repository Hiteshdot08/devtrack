const express = require('express');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { otpLimiter, loginLimiter } = require('../middleware/rateLimiters');
const {
  signupSchema,
  verifySignupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('../validators/authValidators');
const auth = require('../controllers/authController');

const router = express.Router();

router.post('/signup', otpLimiter, validate(signupSchema), auth.signup);
router.post('/verify-signup', loginLimiter, validate(verifySignupSchema), auth.verifySignup);
router.post('/login', loginLimiter, validate(loginSchema), auth.login);
router.post('/forgot-password', otpLimiter, validate(forgotPasswordSchema), auth.forgotPassword);
router.post('/verify-reset', loginLimiter, validate(verifySignupSchema), auth.verifyResetCode);
router.post('/reset-password', loginLimiter, validate(resetPasswordSchema), auth.resetPassword);
router.post('/refresh', auth.refresh);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);

module.exports = router;
