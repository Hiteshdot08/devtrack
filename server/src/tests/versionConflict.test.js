const request = require('supertest');
const app = require('../app');
const { prisma } = require('../config/db');
const { signAccessToken } = require('../utils/jwt');
const issueService = require('../services/issueService');
const { createUser, createTeam } = require('./helpers');

afterAll(async () => {
  await prisma.$disconnect();
});

test('second update with a stale version returns 409 VERSION_CONFLICT', async () => {
  const user = await createUser('conflict');
  const { workspace, project } = await createTeam(user);
  const auth = { Authorization: `Bearer ${signAccessToken(user.id)}` };
  const issue = await issueService.createIssue(workspace.id, project.id, user.id, { title: 'Original' });
  expect(issue.version).toBe(1);

  const url = `/api/workspaces/${workspace.id}/issues/${issue.id}`;

  const first = await request(app).patch(url).set(auth).send({ title: 'First save', version: 1 });
  expect(first.status).toBe(200);
  expect(first.body.issue.version).toBe(2);

  const second = await request(app).patch(url).set(auth).send({ title: 'Second save', version: 1 });
  expect(second.status).toBe(409);
  expect(second.body.error.code).toBe('VERSION_CONFLICT');
  expect(second.body.error.details.current.title).toBe('First save');
  expect(second.body.error.details.current.version).toBe(2);
});
