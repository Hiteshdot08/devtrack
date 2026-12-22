const express = require('express');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { loadWorkspaceMember, requireRole } = require('../middleware/workspace');
const { issueParams } = require('../validators/issueValidators');
const {
  commentSchema,
  listCommentsQuerySchema,
  commentParams,
} = require('../validators/commentValidators');
const comment = require('../controllers/commentController');

const router = express.Router({ mergeParams: true });

router.use(requireAuth, loadWorkspaceMember);

router.get(
  '/issues/:issueId/comments',
  requireRole('viewer'),
  validate({ ...listCommentsQuerySchema, params: issueParams }),
  comment.listComments
);

router.post(
  '/issues/:issueId/comments',
  requireRole('member'),
  validate({ ...commentSchema, params: issueParams }),
  comment.addComment
);

router.patch(
  '/comments/:commentId',
  requireRole('member'),
  validate({ ...commentSchema, params: commentParams }),
  comment.editComment
);

router.delete(
  '/comments/:commentId',
  requireRole('member'),
  validate({ params: commentParams }),
  comment.deleteComment
);

module.exports = router;
