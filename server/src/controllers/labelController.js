const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

const createLabel = asyncHandler(async (req, res) => {
  const { name, color } = req.body;
  const label = await prisma.label.create({
    data: { workspaceId: req.workspaceId, name, color },
  });
  res.status(201).json({ label });
});

const listLabels = asyncHandler(async (req, res) => {
  const labels = await prisma.label.findMany({
    where: { workspaceId: req.workspaceId },
    orderBy: { name: 'asc' },
  });
  res.json({ labels });
});

const deleteLabel = asyncHandler(async (req, res) => {
  const label = await prisma.label.findFirst({
    where: { id: req.params.labelId, workspaceId: req.workspaceId },
  });
  if (!label) throw new ApiError(404, 'Label not found', 'NOT_FOUND');

  await prisma.label.delete({ where: { id: label.id } });
  res.status(204).send();
});

module.exports = { createLabel, listLabels, deleteLabel };
