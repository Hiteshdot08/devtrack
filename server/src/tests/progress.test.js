const { prisma } = require('../config/db');
const progressService = require('../services/progressService');
const { createUser, createTeam } = require('./helpers');

afterAll(async () => {
  await prisma.$disconnect();
});

async function addIssue(workspaceId, projectId, userId, number, extra) {
  return prisma.issue.create({
    data: { workspaceId, projectId, number, title: `Issue ${number}`, reporterId: userId, ...extra },
  });
}

test('a project with 0 issues returns 0 percent and no divide-by-zero', async () => {
  const user = await createUser('empty');
  const { workspace, project } = await createTeam(user);

  const progress = await progressService.getProjectProgress(workspace.id, project.id);
  expect(progress).toEqual({ total: 0, done: 0, overdue: 0, percent: 0, points: null });
});

test('archived issues are excluded and points-based percent is correct', async () => {
  const user = await createUser('points');
  const { workspace, project } = await createTeam(user);
  const ids = [workspace.id, project.id, user.id];

  await addIssue(...ids, 1, { status: 'done', points: 3 });
  await addIssue(...ids, 2, { status: 'todo', points: 1 });
  await addIssue(...ids, 3, { status: 'done', points: 10, archivedAt: new Date() });

  const progress = await progressService.getProjectProgress(workspace.id, project.id);
  expect(progress.total).toBe(2);
  expect(progress.done).toBe(1);
  expect(progress.percent).toBe(50);
  expect(progress.points).toEqual({ total: 4, done: 3, percent: 75 });
});

test('without points the points block is null', async () => {
  const user = await createUser('nopoints');
  const { workspace, project } = await createTeam(user);
  await addIssue(workspace.id, project.id, user.id, 1, { status: 'done' });
  await addIssue(workspace.id, project.id, user.id, 2, { status: 'todo' });
  await addIssue(workspace.id, project.id, user.id, 3, { status: 'todo' });
  await addIssue(workspace.id, project.id, user.id, 4, { status: 'todo' });

  const progress = await progressService.getProjectProgress(workspace.id, project.id);
  expect(progress.percent).toBe(25);
  expect(progress.points).toBeNull();
});
