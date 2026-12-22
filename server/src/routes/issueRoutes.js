const express = require('express');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { loadWorkspaceMember, requireRole } = require('../middleware/workspace');
const { projectParams } = require('../validators/projectValidators');
const {
  createIssueSchema,
  updateIssueSchema,
  moveIssueSchema,
  listIssuesQuerySchema,
  issueParams,
} = require('../validators/issueValidators');
const issue = require('../controllers/issueController');

const router = express.Router({ mergeParams: true });

router.use(requireAuth, loadWorkspaceMember);

router.post(
  '/projects/:projectId/issues',
  requireRole('member'),
  validate({ ...createIssueSchema, params: projectParams }),
  issue.createIssue
);

router.get(
  '/projects/:projectId/issues',
  requireRole('viewer'),
  validate({ ...listIssuesQuerySchema, params: projectParams }),
  issue.listIssues
);

router.get(
  '/issues/:issueId',
  requireRole('viewer'),
  validate({ params: issueParams }),
  issue.getIssue
);

router.patch(
  '/issues/:issueId/move',
  requireRole('member'),
  validate({ ...moveIssueSchema, params: issueParams }),
  issue.moveIssue
);

router.patch(
  '/issues/:issueId',
  requireRole('member'),
  validate({ ...updateIssueSchema, params: issueParams }),
  issue.updateIssue
);

router.delete(
  '/issues/:issueId',
  requireRole('admin'),
  validate({ params: issueParams }),
  issue.archiveIssue
);

module.exports = router;
