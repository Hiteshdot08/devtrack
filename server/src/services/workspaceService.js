const crypto = require('crypto');
const { prisma } = require('../config/db');
const ApiError = require('../utils/apiError');
const { logActivity } = require('./activityService');

function makeSlug(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'workspace';
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

async function createWorkspace(userId, name) {
  return prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: { name, slug: makeSlug(name), createdBy: userId },
    });
    await tx.workspaceMember.create({
      data: { workspaceId: workspace.id, userId, role: 'owner' },
    });
    return { ...workspace, role: 'owner' };
  });
}

async function listMyWorkspaces(userId) {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: 'asc' },
  });
  return memberships.map((m) => ({ ...m.workspace, role: m.role }));
}

async function getWorkspace(workspaceId, role) {
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!workspace) throw new ApiError(404, 'Workspace not found', 'NOT_FOUND');
  return { ...workspace, role };
}

async function listMembers(workspaceId) {
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return members.map((m) => ({ userId: m.userId, role: m.role, joinedAt: m.createdAt, user: m.user }));
}

async function countOwners(tx, workspaceId) {
  return tx.workspaceMember.count({ where: { workspaceId, role: 'owner' } });
}

async function addMember(workspaceId, actorId, email, role) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.emailVerified) {
    throw new ApiError(404, 'No registered user with that email', 'USER_NOT_FOUND');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: user.id } },
    });
    if (existing) {
      throw new ApiError(409, 'User is already a member', 'ALREADY_MEMBER');
    }
    const member = await tx.workspaceMember.create({
      data: { workspaceId, userId: user.id, role },
    });
    await logActivity(tx, {
      workspaceId,
      actorId,
      action: 'member_added',
      field: 'role',
      newValue: role,
    });
    return { userId: member.userId, role: member.role };
  });
}

async function changeRole(workspaceId, actorId, actorRole, targetUserId, newRole) {
  return prisma.$transaction(async (tx) => {
    const target = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    });
    if (!target) throw new ApiError(404, 'Member not found', 'NOT_FOUND');

    if ((target.role === 'owner' || newRole === 'owner') && actorRole !== 'owner') {
      throw new ApiError(403, 'Only an owner can change owner roles', 'FORBIDDEN');
    }

    if (target.role === 'owner' && newRole !== 'owner') {
      if ((await countOwners(tx, workspaceId)) <= 1) {
        throw new ApiError(409, 'Cannot demote the last owner', 'LAST_OWNER');
      }
    }

    if (target.role === newRole) return { userId: targetUserId, role: newRole };

    await tx.workspaceMember.update({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
      data: { role: newRole },
    });
    await logActivity(tx, {
      workspaceId,
      actorId,
      action: 'role_changed',
      field: 'role',
      oldValue: target.role,
      newValue: newRole,
    });
    return { userId: targetUserId, role: newRole };
  });
}

async function removeMember(workspaceId, actorId, actorRole, targetUserId) {
  return prisma.$transaction(async (tx) => {
    const target = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    });
    if (!target) throw new ApiError(404, 'Member not found', 'NOT_FOUND');

    if (target.role === 'owner') {
      if (actorRole !== 'owner') {
        throw new ApiError(403, 'Only an owner can remove an owner', 'FORBIDDEN');
      }
      if ((await countOwners(tx, workspaceId)) <= 1) {
        throw new ApiError(409, 'Cannot remove the last owner', 'LAST_OWNER');
      }
    }

    await tx.workspaceMember.delete({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    });
    await logActivity(tx, {
      workspaceId,
      actorId,
      action: 'member_removed',
      field: 'role',
      oldValue: target.role,
    });
    return { userId: targetUserId };
  });
}

module.exports = {
  createWorkspace,
  listMyWorkspaces,
  getWorkspace,
  listMembers,
  addMember,
  changeRole,
  removeMember,
};
