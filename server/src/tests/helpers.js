const crypto = require('crypto');
const { prisma } = require('../config/db');

async function createUser(name) {
  return prisma.user.create({
    data: {
      name,
      email: `${name}-${crypto.randomUUID()}@test.local`,
      passwordHash: 'not-used-in-this-test',
      emailVerified: true,
    },
  });
}

async function createTeam(user) {
  const workspace = await prisma.workspace.create({
    data: { name: 'Test Team', slug: `t-${crypto.randomUUID()}`, createdBy: user.id },
  });
  await prisma.workspaceMember.create({
    data: { workspaceId: workspace.id, userId: user.id, role: 'owner' },
  });
  const project = await prisma.project.create({
    data: { workspaceId: workspace.id, name: 'Test', key: 'TST' },
  });
  return { workspace, project };
}

module.exports = { createUser, createTeam };
