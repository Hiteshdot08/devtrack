const dbUrl = process.env.DATABASE_URL || '';
if (!/\/devtrack_test(\?|$)/.test(dbUrl)) {
  console.error('Refusing to run: DATABASE_URL must point at devtrack_test');
  process.exit(1);
}

const crypto = require('crypto');
const { prisma } = require('../src/config/db');

const COUNT = 10000;
const STATUSES = ['todo', 'in_progress', 'in_review', 'done'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

async function main() {
  const user = await prisma.user.create({
    data: { name: 'Bulk', email: `bulk-${crypto.randomUUID()}@test.local`, passwordHash: 'x', emailVerified: true },
  });
  const workspace = await prisma.workspace.create({
    data: { name: 'Bulk Team', slug: `bulk-${crypto.randomUUID()}`, createdBy: user.id },
  });
  await prisma.workspaceMember.create({ data: { workspaceId: workspace.id, userId: user.id, role: 'owner' } });
  const project = await prisma.project.create({ data: { workspaceId: workspace.id, name: 'Bulk', key: 'BULK' } });

  const rows = Array.from({ length: COUNT }, (_, i) => ({
    workspaceId: workspace.id,
    projectId: project.id,
    number: i + 1,
    title: `Bulk issue ${i + 1}`,
    status: STATUSES[i % 4],
    priority: PRIORITIES[i % 4],
    assigneeId: i % 3 === 0 ? null : user.id,
    reporterId: user.id,
  }));
  await prisma.issue.createMany({ data: rows });

  console.log(`Seeded ${COUNT} issues`);
  console.log(`WORKSPACE_ID=${workspace.id}`);
  console.log(`PROJECT_ID=${project.id}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
