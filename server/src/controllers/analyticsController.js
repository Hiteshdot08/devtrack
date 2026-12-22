const { Prisma } = require('@prisma/client');
const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const progressService = require('../services/progressService');
const { ISSUE_STATUS } = require('../config/constants');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readProjectId(req, required = false) {
  const { projectId } = req.query;
  if (!projectId) {
    if (required) throw new ApiError(400, 'projectId query parameter is required', 'VALIDATION_ERROR');
    return undefined;
  }
  if (!UUID_REGEX.test(projectId)) {
    throw new ApiError(400, 'projectId must be a valid id', 'VALIDATION_ERROR');
  }
  return projectId;
}

const statusBreakdown = asyncHandler(async (req, res) => {
  const projectId = readProjectId(req);
  const rows = await prisma.issue.groupBy({
    by: ['status'],
    where: { workspaceId: req.workspaceId, archivedAt: null, ...(projectId ? { projectId } : {}) },
    _count: { _all: true },
  });

  const counts = Object.fromEntries(ISSUE_STATUS.map((s) => [s, 0]));
  for (const row of rows) counts[row.status] = row._count._all;
  res.json({ breakdown: counts });
});

const memberContribution = asyncHandler(async (req, res) => {
  const projectId = readProjectId(req, true);
  const members = await progressService.getMemberContribution(req.workspaceId, projectId);
  res.json({ members });
});

const completionOverTime = asyncHandler(async (req, res) => {
  const projectId = readProjectId(req);
  const projectFilter = projectId ? Prisma.sql`AND "projectId" = ${projectId}` : Prisma.empty;

  const rows = await prisma.$queryRaw`
    SELECT date_trunc('day', "updatedAt")::date AS day, COUNT(*)::int AS count
    FROM issues
    WHERE "workspaceId" = ${req.workspaceId}
      AND status = 'done'
      AND "archivedAt" IS NULL
      AND "updatedAt" >= now() - interval '30 days'
      ${projectFilter}
    GROUP BY 1
    ORDER BY 1 ASC
  `;

  res.json({
    completion: rows.map((r) => ({ day: r.day.toISOString().slice(0, 10), count: r.count })),
  });
});

module.exports = { statusBreakdown, memberContribution, completionOverTime };
