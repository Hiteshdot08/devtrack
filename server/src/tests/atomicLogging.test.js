jest.mock('../services/activityService', () => {
  const actual = jest.requireActual('../services/activityService');
  return { ...actual, logActivity: jest.fn(actual.logActivity) };
});

const { prisma } = require('../config/db');
const activityService = require('../services/activityService');
const issueService = require('../services/issueService');
const { createUser, createTeam } = require('./helpers');

afterAll(async () => {
  await prisma.$disconnect();
});

test('if the activity log insert fails, the issue change rolls back', async () => {
  const user = await createUser('atomic');
  const { workspace, project } = await createTeam(user);
  const issue = await issueService.createIssue(workspace.id, project.id, user.id, { title: 'Before' });

  activityService.logActivity.mockRejectedValueOnce(new Error('log insert failed'));

  await expect(
    issueService.updateIssue(workspace.id, issue.id, user.id, { title: 'After' }, issue.version)
  ).rejects.toThrow('log insert failed');

  const stored = await prisma.issue.findUnique({ where: { id: issue.id } });
  expect(stored.title).toBe('Before');
  expect(stored.version).toBe(1);
});
