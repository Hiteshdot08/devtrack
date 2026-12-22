const asyncHandler = require('../utils/asyncHandler');
const issueService = require('../services/issueService');

const createIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.createIssue(
    req.workspaceId,
    req.params.projectId,
    req.user.id,
    req.body
  );
  res.status(201).json({ issue });
});

const listIssues = asyncHandler(async (req, res) => {
  const result = await issueService.listIssues(
    req.workspaceId,
    req.params.projectId,
    req.query
  );
  res.json(result);
});

const getIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.getIssue(req.workspaceId, req.params.issueId);
  res.json({ issue });
});

const updateIssue = asyncHandler(async (req, res) => {
  const { version, ...data } = req.body;
  const issue = await issueService.updateIssue(
    req.workspaceId,
    req.params.issueId,
    req.user.id,
    data,
    version
  );
  res.json({ issue });
});

const moveIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.moveIssue(
    req.workspaceId,
    req.params.issueId,
    req.user.id,
    req.body.status,
    req.body.version
  );
  res.json({ issue });
});

const archiveIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.archiveIssue(
    req.workspaceId,
    req.params.issueId,
    req.user.id
  );
  res.json({ issue });
});

module.exports = {
  createIssue,
  listIssues,
  getIssue,
  updateIssue,
  moveIssue,
  archiveIssue,
};
