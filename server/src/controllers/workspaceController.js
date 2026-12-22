const asyncHandler = require('../utils/asyncHandler');
const workspaceService = require('../services/workspaceService');

const createWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.createWorkspace(req.user.id, req.body.name);
  res.status(201).json({ workspace });
});

const listMyWorkspaces = asyncHandler(async (req, res) => {
  const workspaces = await workspaceService.listMyWorkspaces(req.user.id);
  res.json({ workspaces });
});

const getWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.getWorkspace(req.workspaceId, req.memberRole);
  res.json({ workspace });
});

const listMembers = asyncHandler(async (req, res) => {
  const members = await workspaceService.listMembers(req.workspaceId);
  res.json({ members });
});

const addMember = asyncHandler(async (req, res) => {
  const member = await workspaceService.addMember(
    req.workspaceId,
    req.user.id,
    req.body.email,
    req.body.role
  );
  res.status(201).json({ member });
});

const changeRole = asyncHandler(async (req, res) => {
  const member = await workspaceService.changeRole(
    req.workspaceId,
    req.user.id,
    req.memberRole,
    req.params.userId,
    req.body.role
  );
  res.json({ member });
});

const removeMember = asyncHandler(async (req, res) => {
  await workspaceService.removeMember(
    req.workspaceId,
    req.user.id,
    req.memberRole,
    req.params.userId
  );
  res.status(204).send();
});

module.exports = {
  createWorkspace,
  listMyWorkspaces,
  getWorkspace,
  listMembers,
  addMember,
  changeRole,
  removeMember,
};
