const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const { parsePagination } = require('../utils/pagination');
const { logActivity, diffIssue } = require('./activityService');
const { notifyAssigned } = require('./notificationService');

const ISSUE_INCLUDE = {
  labels: { include: { label: true } },
  assignee: { select: { id: true, name: true } },
  reporter: { select: { id: true, name: true } },
  project: { select: { id: true, key: true } },
};

// The board only needs labels and the project key, so skip assignee and reporter
const BOARD_INCLUDE = {
  labels: { include: { label: true } },
  project: { select: { id: true, key: true } },
};

async function findIssueOrThrow(client, workspaceId, issueId) {
  const issue = await client.issue.findFirst({
    where: { id: issueId, workspaceId },
    include: ISSUE_INCLUDE,
  });
  if (!issue) throw new ApiError(404, 'Issue not found', 'NOT_FOUND');
  return issue;
}

async function assertAssigneeInWorkspace(client, workspaceId, assigneeId) {
  if (!assigneeId) return;
  const member = await client.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: assigneeId } },
  });
  if (!member) throw new ApiError(400, 'Assignee is not a member of this workspace', 'INVALID_ASSIGNEE');
}

async function assertLabelsInWorkspace(client, workspaceId, labelIds) {
  if (!labelIds || labelIds.length === 0) return;
  const count = await client.label.count({ where: { workspaceId, id: { in: labelIds } } });
  if (count !== labelIds.length) throw new ApiError(400, 'One or more labels not found', 'INVALID_LABEL');
}

async function createIssueOnce(workspaceId, projectId, actorId, data) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findFirst({ where: { id: projectId, workspaceId } });
    if (!project) throw new ApiError(404, 'Project not found', 'NOT_FOUND');
    if (project.archivedAt) throw new ApiError(409, 'Project is archived', 'PROJECT_ARCHIVED');

    await assertAssigneeInWorkspace(tx, workspaceId, data.assigneeId);
    await assertLabelsInWorkspace(tx, workspaceId, data.labelIds);

    const agg = await tx.issue.aggregate({ where: { projectId }, _max: { number: true } });
    const number = (agg._max.number || 0) + 1;

    const { labelIds, ...fields } = data;
    const created = await tx.issue.create({
      data: {
        ...fields,
        workspaceId,
        projectId,
        number,
        reporterId: actorId,
        ...(labelIds && labelIds.length
          ? { labels: { create: labelIds.map((labelId) => ({ labelId })) } }
          : {}),
      },
    });

    await logActivity(tx, {
      workspaceId,
      issueId: created.id,
      actorId,
      action: 'issue_created',
      field: 'title',
      newValue: created.title,
    });

    return findIssueOrThrow(tx, workspaceId, created.id);
  });
}

async function createIssueWithRetry(workspaceId, projectId, actorId, data) {
  try {
    return await createIssueOnce(workspaceId, projectId, actorId, data);
  } catch (err) {
    if (err.code === 'P2002') {
      return createIssueOnce(workspaceId, projectId, actorId, data);
    }
    throw err;
  }
}

async function versionConflict(workspaceId, issueId) {
  const current = await findIssueOrThrow(prisma, workspaceId, issueId);
  const err = new ApiError(409, 'Issue was changed by someone else', 'VERSION_CONFLICT');
  err.details = { current };
  return err;
}

async function checkBlocker(tx, before, fields) {
  const changed = fields.blockedById !== undefined && fields.blockedById !== before.blockedById;
  const blockerId = fields.blockedById === undefined ? before.blockedById : fields.blockedById;
  if (!blockerId) return;

  const where = { workspaceId: before.workspaceId, projectId: before.projectId };
  const blocker = await tx.issue.findFirst({ where: { ...where, id: blockerId } });
  if (changed) {
    if (!blocker || blocker.archivedAt) {
      throw new ApiError(400, 'Blocking issue must be in the same project', 'INVALID_BLOCKER');
    }
    for (let next = blocker; next; ) {
      if (next.id === before.id) throw new ApiError(400, 'These issues would block each other', 'BLOCKER_CYCLE');
      next = next.blockedById && (await tx.issue.findFirst({ where: { ...where, id: next.blockedById } }));
    }
  }

  const status = fields.status ?? before.status;
  const needsCheck = status === 'done' && (before.status !== 'done' || changed);
  if (needsCheck && blocker && !blocker.archivedAt && blocker.status !== 'done') {
    throw new ApiError(409, `Blocked by #${blocker.number}. Finish that issue first.`, 'ISSUE_BLOCKED');
  }
}

async function updateIssue(workspaceId, issueId, actorId, data, expectedVersion) {
  const { labelIds, version, ...fields } = data;

  const result = await prisma.$transaction(async (tx) => {
    const before = await findIssueOrThrow(tx, workspaceId, issueId);
    if (before.archivedAt) throw new ApiError(409, 'Issue is archived', 'ISSUE_ARCHIVED');

    if (fields.assigneeId !== undefined) {
      await assertAssigneeInWorkspace(tx, workspaceId, fields.assigneeId);
    }
    await assertLabelsInWorkspace(tx, workspaceId, labelIds);
    await checkBlocker(tx, before, fields);

    const updated = await tx.issue.updateMany({
      where: { id: issueId, workspaceId, version: expectedVersion },
      data: { ...fields, version: { increment: 1 } },
    });
    if (updated.count === 0) return { conflict: true };

    if (labelIds) {
      await tx.issueLabel.deleteMany({ where: { issueId } });
      if (labelIds.length) {
        await tx.issueLabel.createMany({ data: labelIds.map((labelId) => ({ issueId, labelId })) });
      }
    }

    const after = await findIssueOrThrow(tx, workspaceId, issueId);

    const changes = diffIssue(before, after);
    for (const change of changes) {
      await logActivity(tx, {
        workspaceId,
        issueId,
        actorId,
        action: change.field === 'status' ? 'status_changed' : change.field === 'assigneeId' ? 'assigned' : 'issue_updated',
        field: change.field,
        oldValue: change.oldValue,
        newValue: change.newValue,
      });
    }
    if (before.blockedById !== after.blockedById && !changes.some((c) => c.field === 'blockedById')) {
      await logActivity(tx, { workspaceId, issueId, actorId, action: 'issue_updated', field: 'blockedById', oldValue: before.blockedById, newValue: after.blockedById });
    }
    const newAssignee = after.assigneeId !== before.assigneeId ? after.assigneeId : null;
    return { issue: after, newAssignee };
  });

  if (result.conflict) throw await versionConflict(workspaceId, issueId);
  await notifyAssigned(workspaceId, issueId, actorId, result.newAssignee);
  return result.issue;
}

async function moveIssue(workspaceId, issueId, actorId, newStatus, expectedVersion) {
  return updateIssue(workspaceId, issueId, actorId, { status: newStatus }, expectedVersion);
}

async function archiveIssue(workspaceId, issueId, actorId) {
  return prisma.$transaction(async (tx) => {
    const before = await findIssueOrThrow(tx, workspaceId, issueId);
    if (before.archivedAt) return before;

    await tx.issue.updateMany({
      where: { id: issueId, workspaceId },
      data: { archivedAt: new Date(), version: { increment: 1 } },
    });
    await logActivity(tx, {
      workspaceId,
      issueId,
      actorId,
      action: 'issue_archived',
    });
    return findIssueOrThrow(tx, workspaceId, issueId);
  });
}

async function getIssue(workspaceId, issueId) {
  const issue = await findIssueOrThrow(prisma, workspaceId, issueId);
  const [commentCount, activity] = await Promise.all([
    prisma.comment.count({ where: { issueId, workspaceId } }),
    prisma.activityLog.findMany({
      where: { issueId, workspaceId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 10,
      include: { actor: { select: { id: true, name: true } } },
    }),
  ]);
  return { ...issue, commentCount, activity };
}

async function listIssues(workspaceId, projectId, filters = {}, query = {}) {
  const { take, cursor } = parsePagination({ limit: filters.limit, cursor: filters.cursor });

  const where = { workspaceId, projectId, archivedAt: null };
  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.assigneeId) where.assigneeId = filters.assigneeId;
  if (filters.labelId) where.labels = { some: { labelId: filters.labelId } };
  if (filters.q) where.title = { contains: filters.q, mode: 'insensitive' };

  const rows = await prisma.issue.findMany({
    where,
    orderBy: [{ number: 'asc' }, { id: 'asc' }],
    take: take + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: BOARD_INCLUDE,
  });

  const hasMore = rows.length > take;
  const items = hasMore ? rows.slice(0, take) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

async function createIssue(workspaceId, projectId, actorId, data) {
  const issue = await createIssueWithRetry(workspaceId, projectId, actorId, data);
  await notifyAssigned(workspaceId, issue.id, actorId, issue.assigneeId);
  return issue;
}

module.exports = {
  createIssue,
  updateIssue,
  moveIssue,
  archiveIssue,
  getIssue,
  listIssues,
};
