const asyncHandler = require('../utils/asyncHandler');
const activityService = require('../services/activityService');

const listWorkspaceActivity = asyncHandler(async (req, res) => {
  const result = await activityService.listActivity(req.workspaceId, {}, req.query);
  res.json(result);
});

const listIssueActivity = asyncHandler(async (req, res) => {
  const result = await activityService.listActivity(
    req.workspaceId,
    { issueId: req.params.issueId },
    req.query
  );
  res.json(result);
});

module.exports = { listWorkspaceActivity, listIssueActivity };
