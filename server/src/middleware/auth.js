const { prisma } = require('../config/db');
const { verifyAccessToken } = require('../utils/jwt');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired token', 'INVALID_TOKEN');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      email: true,
      name: true,
      emailVerified: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new ApiError(401, 'User no longer exists', 'UNAUTHORIZED');
  }

  req.user = user;
  next();
});

module.exports = { requireAuth };
