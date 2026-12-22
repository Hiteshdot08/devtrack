const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const progressService = require('../services/progressService');

async function findProjectOrThrow(workspaceId, projectId) {
  const project = await prisma.project.findFirst({ where: { id: projectId, workspaceId } });
  if (!project) throw new ApiError(404, 'Project not found', 'NOT_FOUND');
  return project;
}

const createProject = asyncHandler(async (req, res) => {
  const { name, key, description } = req.body;
  const project = await prisma.project.create({
    data: { workspaceId: req.workspaceId, name, key, description },
  });
  res.status(201).json({ project });
});

const listProjects = asyncHandler(async (req, res) => {
  const projects = await prisma.project.findMany({
    where: { workspaceId: req.workspaceId, archivedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ projects });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await findProjectOrThrow(req.workspaceId, req.params.projectId);
  res.json({ project });
});

const updateProject = asyncHandler(async (req, res) => {
  await findProjectOrThrow(req.workspaceId, req.params.projectId);
  const project = await prisma.project.update({
    where: { id: req.params.projectId },
    data: req.body,
  });
  res.json({ project });
});

const archiveProject = asyncHandler(async (req, res) => {
  await findProjectOrThrow(req.workspaceId, req.params.projectId);
  const project = await prisma.project.update({
    where: { id: req.params.projectId },
    data: { archivedAt: new Date() },
  });
  res.json({ project });
});

const getProgress = asyncHandler(async (req, res) => {
  const progress = await progressService.getProjectProgress(req.workspaceId, req.params.projectId);
  res.json({ progress });
});

module.exports = {
  createProject,
  listProjects,
  getProject,
  updateProject,
  archiveProject,
  getProgress,
};
