const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const { emitToUser } = require('../sockets');

async function createNotification({ userId, workspaceId, issueId, type, message }) {
  const notification = await prisma.notification.create({
    data: { userId, workspaceId, issueId, type, message },
  });
  emitToUser(userId, 'notification_created', notification);
  return notification;
}

async function describe(workspaceId, issueId, actorId) {
  const [issue, actor] = await Promise.all([
    prisma.issue.findFirst({
      where: { id: issueId, workspaceId },
      select: { number: true, title: true, reporterId: true, assigneeId: true, project: { select: { key: true } } },
    }),
    prisma.user.findUnique({ where: { id: actorId }, select: { name: true } }),
  ]);
  return { issue, actorName: actor?.name || 'Someone' };
}

async function notifyAssigned(workspaceId, issueId, actorId, assigneeId) {
  if (!assigneeId || assigneeId === actorId) return;
  try {
    const { issue, actorName } = await describe(workspaceId, issueId, actorId);
    if (!issue) return;
    await createNotification({
      userId: assigneeId,
      workspaceId,
      issueId,
      type: 'assigned',
      message: `${actorName} assigned you ${issue.project.key}-${issue.number}: ${issue.title}`,
    });
  } catch (err) {
    console.error('notifyAssigned failed:', err.message);
  }
}

async function notifyComment(workspaceId, issueId, actorId) {
  try {
    const { issue, actorName } = await describe(workspaceId, issueId, actorId);
    if (!issue) return;
    const recipients = new Set([issue.reporterId, issue.assigneeId].filter((id) => id && id !== actorId));
    for (const userId of recipients) {
      await createNotification({
        userId,
        workspaceId,
        issueId,
        type: 'comment',
        message: `${actorName} commented on ${issue.project.key}-${issue.number}: ${issue.title}`,
      });
    }
  } catch (err) {
    console.error('notifyComment failed:', err.message);
  }
}

async function listNotifications(userId) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 30,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, unreadCount };
}

async function markRead(userId, id) {
  const result = await prisma.notification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: new Date() },
  });
  const exists = result.count || (await prisma.notification.count({ where: { id, userId } }));
  if (!exists) throw new ApiError(404, 'Notification not found', 'NOT_FOUND');
}

async function markAllRead(userId) {
  await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}

module.exports = { notifyAssigned, notifyComment, listNotifications, markRead, markAllRead };
