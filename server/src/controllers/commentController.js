const asyncHandler = require('../utils/asyncHandler');
const commentService = require('../services/commentService');

const listComments = asyncHandler(async (req, res) => {
  const result = await commentService.listComments(
    req.workspaceId,
    req.params.issueId,
    req.query
  );
  res.json(result);
});

const addComment = asyncHandler(async (req, res) => {
  const comment = await commentService.addComment(
    req.workspaceId,
    req.params.issueId,
    req.user.id,
    req.body.body
  );
  res.status(201).json({ comment });
});

const editComment = asyncHandler(async (req, res) => {
  const comment = await commentService.editComment(
    req.workspaceId,
    req.params.commentId,
    req.user.id,
    req.body.body
  );
  res.json({ comment });
});

const deleteComment = asyncHandler(async (req, res) => {
  await commentService.deleteComment(
    req.workspaceId,
    req.params.commentId,
    req.user.id,
    req.memberRole
  );
  res.status(204).send();
});

module.exports = { listComments, addComment, editComment, deleteComment };
