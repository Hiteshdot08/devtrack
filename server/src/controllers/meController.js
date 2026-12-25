const { prisma } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

const listMyIssues = asyncHandler(async (req, res) => {
  const where = {
    assigneeId: req.user.id,
    archivedAt: null,
    status: { not: 'done' },
    project: { archivedAt: null },
    workspace: { members: { some: { userId: req.user.id } } },
  };

  // Due dates are stored as midnight UTC, so "due today" is not overdue yet
  const today = new Date(new Date().toISOString().slice(0, 10));

  const [items, overdueCount] = await Promise.all([
    prisma.issue.findMany({
      where,
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      take: 100,
      include: {
        project: { select: { id: true, key: true, name: true } },
        workspace: { select: { id: true, name: true } },
      },
    }),
    prisma.issue.count({ where: { ...where, dueDate: { lt: today } } }),
  ]);

  res.json({ items, overdueCount });
});

module.exports = { listMyIssues };
