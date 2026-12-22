const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { loadWorkspaceMember, requireRole } = require('../middleware/workspace');
const { issueParams } = require('../validators/issueValidators');
const { PAGE_SIZE_MAX } = require('../config/constants');
const activity = require('../controllers/activityController');

const router = express.Router({ mergeParams: true });

const activityQuery = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).optional(),
});

router.use(requireAuth, loadWorkspaceMember);

router.get(
  '/activity',
  requireRole('viewer'),
  validate({ query: activityQuery }),
  activity.listWorkspaceActivity
);

router.get(
  '/issues/:issueId/activity',
  requireRole('viewer'),
  validate({ query: activityQuery, params: issueParams }),
  activity.listIssueActivity
);

module.exports = router;
