const ROLES = ['owner', 'admin', 'member', 'viewer'];

const ROLE_RANK = { viewer: 1, member: 2, admin: 3, owner: 4 };

const ISSUE_STATUS = ['todo', 'in_progress', 'in_review', 'done'];

const ISSUE_PRIORITY = ['low', 'medium', 'high', 'urgent'];

const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

const BCRYPT_ROUNDS = 12;

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '7d';

const OTP_EXPIRY_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;

const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 100;

module.exports = {
  ROLES,
  ROLE_RANK,
  ISSUE_STATUS,
  ISSUE_PRIORITY,
  PASSWORD_REGEX,
  BCRYPT_ROUNDS,
  ACCESS_TOKEN_TTL,
  REFRESH_TOKEN_TTL,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  PAGE_SIZE_DEFAULT,
  PAGE_SIZE_MAX,
};
