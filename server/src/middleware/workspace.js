const { prisma } = require('../config/db');
const { ROLE_RANK } = require('../config/constants');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const loadWorkspaceMember = asyncHandler(async (req, res, next) => {
  const { workspaceId } = req.params;

  if (!UUID_REGEX.test(workspaceId)) {
    throw new ApiError(404, 'Workspace not found', 'NOT_FOUND');
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId: req.user.id },
    },
    select: { role: true },
  });

  if (!membership) {
    throw new ApiError(404, 'Workspace not found', 'NOT_FOUND');
  }

  req.workspaceId = workspaceId;
  req.memberRole = membership.role;
  next();
});

function requireRole(minRole) {
  return (req, res, next) => {
    if (ROLE_RANK[req.memberRole] < ROLE_RANK[minRole]) {
      return next(new ApiError(403, 'You do not have permission to do this', 'FORBIDDEN'));
    }
    next();
  };
}

module.exports = { loadWorkspaceMember, requireRole };
