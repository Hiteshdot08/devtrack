const express = require('express');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { loadWorkspaceMember, requireRole } = require('../middleware/workspace');
const { inviteLimiter } = require('../middleware/rateLimiters');
const {
  createWorkspaceSchema,
  addMemberSchema,
  changeRoleSchema,
  workspaceParams,
  memberParams,
} = require('../validators/workspaceValidators');
const ws = require('../controllers/workspaceController');

const router = express.Router({ mergeParams: true });

router.post('/', requireAuth, validate(createWorkspaceSchema), ws.createWorkspace);
router.get('/', requireAuth, ws.listMyWorkspaces);

router.get(
  '/:workspaceId',
  requireAuth,
  loadWorkspaceMember,
  requireRole('viewer'),
  ws.getWorkspace
);

router.get(
  '/:workspaceId/members',
  requireAuth,
  loadWorkspaceMember,
  requireRole('viewer'),
  ws.listMembers
);

router.post(
  '/:workspaceId/members',
  requireAuth,
  inviteLimiter,
  loadWorkspaceMember,
  requireRole('admin'),
  validate({ ...addMemberSchema, params: workspaceParams }),
  ws.addMember
);

router.patch(
  '/:workspaceId/members/:userId',
  requireAuth,
  loadWorkspaceMember,
  requireRole('admin'),
  validate({ ...changeRoleSchema, params: memberParams }),
  ws.changeRole
);

router.delete(
  '/:workspaceId/members/:userId',
  requireAuth,
  loadWorkspaceMember,
  requireRole('admin'),
  validate({ params: memberParams }),
  ws.removeMember
);

module.exports = router;
