const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const { parsePagination } = require('../utils/pagination');
const { logActivity } = require('./activityService');
const { notifyComment } = require('./notificationService');
const { ROLE_RANK } = require('../config/constants');

const AUTHOR_SELECT = { select: { id: true, name: true } };

async function findCommentOrThrow(client, workspaceId, commentId) {
  const comment = await client.comment.findFirst({ where: { id: commentId, workspaceId } });
  if (!comment) throw new ApiError(404, 'Comment not found', 'NOT_FOUND');
  return comment;
}

async function listComments(workspaceId, issueId, query = {}) {
  const issue = await prisma.issue.findFirst({ where: { id: issueId, workspaceId }, select: { id: true } });
  if (!issue) throw new ApiError(404, 'Issue not found', 'NOT_FOUND');

  const { take, cursor } = parsePagination(query);
  const rows = await prisma.comment.findMany({
    where: { issueId, workspaceId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: take + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { author: AUTHOR_SELECT },
  });

  const hasMore = rows.length > take;
  const items = hasMore ? rows.slice(0, take) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

async function addCommentInner(workspaceId, issueId, actorId, body) {
  return prisma.$transaction(async (tx) => {
    const issue = await tx.issue.findFirst({ where: { id: issueId, workspaceId }, select: { id: true } });
    if (!issue) throw new ApiError(404, 'Issue not found', 'NOT_FOUND');

    const comment = await tx.comment.create({
      data: { workspaceId, issueId, authorId: actorId, body },
      include: { author: AUTHOR_SELECT },
    });
    await logActivity(tx, {
      workspaceId,
      issueId,
      actorId,
      action: 'comment_added',
      field: 'comment',
      newValue: body.slice(0, 200),
    });
    return comment;
  });
}

async function editComment(workspaceId, commentId, actorId, body) {
  return prisma.$transaction(async (tx) => {
    const comment = await findCommentOrThrow(tx, workspaceId, commentId);
    if (comment.authorId !== actorId) {
      throw new ApiError(403, 'Only the author can edit this comment', 'FORBIDDEN');
    }
    const updated = await tx.comment.update({
      where: { id: commentId },
      data: { body, editedAt: new Date() },
      include: { author: AUTHOR_SELECT },
    });
    await logActivity(tx, {
      workspaceId,
      issueId: comment.issueId,
      actorId,
      action: 'comment_edited',
      field: 'comment',
      oldValue: comment.body.slice(0, 200),
      newValue: body.slice(0, 200),
    });
    return updated;
  });
}

async function deleteComment(workspaceId, commentId, actorId, actorRole) {
  return prisma.$transaction(async (tx) => {
    const comment = await findCommentOrThrow(tx, workspaceId, commentId);
    const isAuthor = comment.authorId === actorId;
    const isAdmin = ROLE_RANK[actorRole] >= ROLE_RANK.admin;
    if (!isAuthor && !isAdmin) {
      throw new ApiError(403, 'Only the author or an admin can delete this comment', 'FORBIDDEN');
    }
    await tx.comment.delete({ where: { id: commentId } });
    await logActivity(tx, {
      workspaceId,
      issueId: comment.issueId,
      actorId,
      action: 'comment_deleted',
      field: 'comment',
      oldValue: comment.body.slice(0, 200),
    });
    return { id: commentId };
  });
}

async function addComment(workspaceId, issueId, actorId, body) {
  const comment = await addCommentInner(workspaceId, issueId, actorId, body);
  await notifyComment(workspaceId, issueId, actorId);
  return comment;
}

module.exports = { listComments, addComment, editComment, deleteComment };
