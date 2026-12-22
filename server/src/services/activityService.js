const { prisma } = require('../config/db');
const { parsePagination } = require('../utils/pagination');

const TRACKED_FIELDS = [
  'title',
  'description',
  'status',
  'priority',
  'assigneeId',
  'dueDate',
  'points',
];

function normalize(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function diffIssue(before, after) {
  const changes = [];
  for (const field of TRACKED_FIELDS) {
    const oldValue = normalize(before[field]);
    const newValue = normalize(after[field]);
    if (oldValue !== newValue) {
      changes.push({ field, oldValue, newValue });
    }
  }
  return changes;
}

async function logActivity(tx, { workspaceId, issueId = null, actorId, action, field = null, oldValue = null, newValue = null }) {
  return tx.activityLog.create({
    data: {
      workspaceId,
      issueId,
      actorId,
      action,
      field,
      oldValue: normalize(oldValue),
      newValue: normalize(newValue),
    },
  });
}

async function listActivity(workspaceId, filters = {}, query = {}) {
  const { take, cursor } = parsePagination(query);
  const where = { workspaceId };
  if (filters.issueId) where.issueId = filters.issueId;

  const rows = await prisma.activityLog.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: take + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { actor: { select: { id: true, name: true } } },
  });

  const hasMore = rows.length > take;
  const items = hasMore ? rows.slice(0, take) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

module.exports = { logActivity, diffIssue, listActivity };
