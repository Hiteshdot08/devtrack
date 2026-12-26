const { prisma } = require('../config/db');
const issueService = require('../services/issueService');

afterAll(() => prisma.$disconnect());

test('a blocked issue cannot be done before its blocker', async () => {
  const stamp = Date.now();
  const user = await prisma.user.create({
    data: { name: 'Block', email: `block-${stamp}@test.local`, passwordHash: 'x', emailVerified: true },
  });
  const ws = await prisma.workspace.create({ data: { name: 'Block', slug: `block-${stamp}`, createdBy: user.id } });
  await prisma.workspaceMember.create({ data: { workspaceId: ws.id, userId: user.id, role: 'owner' } });
  const project = await prisma.project.create({ data: { workspaceId: ws.id, name: 'Block', key: 'BLK' } });
  const make = (number) =>
    prisma.issue.create({
      data: { workspaceId: ws.id, projectId: project.id, number, title: `Issue ${number}`, reporterId: user.id },
    });
  const first = await make(1);
  const second = await make(2);

  await issueService.updateIssue(ws.id, second.id, user.id, { blockedById: first.id }, 1);
  await expect(issueService.moveIssue(ws.id, second.id, user.id, 'done', 2)).rejects.toMatchObject({ code: 'ISSUE_BLOCKED' });
  await expect(
    issueService.updateIssue(ws.id, first.id, user.id, { blockedById: second.id }, 1)
  ).rejects.toMatchObject({ code: 'BLOCKER_CYCLE' });

  await issueService.moveIssue(ws.id, first.id, user.id, 'done', 1);
  const done = await issueService.moveIssue(ws.id, second.id, user.id, 'done', 2);
  expect(done.status).toBe('done');
});
