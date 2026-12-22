const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');

function percent(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

async function assertProject(workspaceId, projectId) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });
  if (!project) throw new ApiError(404, 'Project not found', 'NOT_FOUND');
}

async function getProjectProgress(workspaceId, projectId) {
  await assertProject(workspaceId, projectId);

  const base = { workspaceId, projectId, archivedAt: null };

  const [total, done, allPoints, donePoints] = await Promise.all([
    prisma.issue.count({ where: base }),
    prisma.issue.count({ where: { ...base, status: 'done' } }),
    prisma.issue.aggregate({ where: base, _sum: { points: true } }),
    prisma.issue.aggregate({ where: { ...base, status: 'done' }, _sum: { points: true } }),
  ]);

  const totalPoints = allPoints._sum.points || 0;
  const doneTotalPoints = donePoints._sum.points || 0;
  const usesPoints = totalPoints > 0;

  return {
    total,
    done,
    percent: percent(done, total),
    points: usesPoints
      ? { total: totalPoints, done: doneTotalPoints, percent: percent(doneTotalPoints, totalPoints) }
      : null,
  };
}

async function getMemberContribution(workspaceId, projectId) {
  await assertProject(workspaceId, projectId);

  const rows = await prisma.issue.groupBy({
    by: ['assigneeId'],
    where: { workspaceId, projectId, archivedAt: null, status: 'done', assigneeId: { not: null } },
    _count: { _all: true },
    _sum: { points: true },
  });

  const users = await prisma.user.findMany({
    where: { id: { in: rows.map((r) => r.assigneeId) } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));

  return rows
    .map((r) => ({
      userId: r.assigneeId,
      name: names.get(r.assigneeId) || 'Unknown',
      doneIssues: r._count._all,
      points: r._sum.points || 0,
    }))
    .sort((a, b) => b.doneIssues - a.doneIssues);
}

module.exports = { getProjectProgress, getMemberContribution };
