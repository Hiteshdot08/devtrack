const { z } = require('zod');
const { PASSWORD_REGEX } = require('../config/constants');

const email = z.string().trim().toLowerCase().pipe(z.email());

const signupSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(60),
    email,
    password: z
      .string()
      .regex(PASSWORD_REGEX, 'Password must be at least 8 characters with at least one letter and one number'),
  }),
};

const verifySignupSchema = {
  body: z.object({
    email,
    code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
  }),
};

const loginSchema = {
  body: z.object({
    email,
    password: z.string().min(1),
  }),
};

const refreshSchema = {
  body: z.object({
    refreshToken: z.string().min(1).optional(),
  }),
};

const forgotPasswordSchema = { body: z.object({ email }) };

const resetPasswordSchema = {
  body: verifySignupSchema.body.extend({ password: signupSchema.body.shape.password }),
};

module.exports = {
  signupSchema, verifySignupSchema, loginSchema, refreshSchema,
  forgotPasswordSchema, resetPasswordSchema,
};
