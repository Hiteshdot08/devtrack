const request = require('supertest');
const app = require('../app');
const { prisma } = require('../config/db');
const { signAccessToken } = require('../utils/jwt');

async function createUser(name) {
  const user = await prisma.user.create({
    data: {
      name,
      email: `${name}-${Date.now()}@test.local`,
      passwordHash: 'not-used-in-this-test',
      emailVerified: true,
    },
  });
  return { id: user.id, email: user.email, auth: { Authorization: `Bearer ${signAccessToken(user.id)}` } };
}

let owner;
let viewer;
let base;
let projectId;
let issueId;

beforeAll(async () => {
  owner = await createUser('owner');
  viewer = await createUser('viewer');

  const ws = await request(app).post('/api/workspaces').set(owner.auth).send({ name: 'Perm Team' });
  base = `/api/workspaces/${ws.body.workspace.id}`;

  await request(app)
    .post(`${base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: 'viewer' })
    .expect(201);

  const project = await request(app)
    .post(`${base}/projects`)
    .set(owner.auth)
    .send({ name: 'Perm', key: 'PERM' });
  projectId = project.body.project.id;

  const issue = await request(app)
    .post(`${base}/projects/${projectId}/issues`)
    .set(owner.auth)
    .send({ title: 'Original' });
  issueId = issue.body.issue.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

test('viewer can read but cannot create', async () => {
  await request(app).get(`${base}/issues/${issueId}`).set(viewer.auth).expect(200);
  await request(app)
    .post(`${base}/projects/${projectId}/issues`)
    .set(viewer.auth)
    .send({ title: 'Nope' })
    .expect(403);
});

test('stale version is rejected and not logged', async () => {
  const url = `${base}/issues/${issueId}`;
  await request(app).patch(url).set(owner.auth).send({ title: 'First', version: 1 }).expect(200);

  const stale = await request(app).patch(url).set(owner.auth).send({ title: 'Second', version: 1 });
  expect(stale.status).toBe(409);
  expect(stale.body.error.code).toBe('VERSION_CONFLICT');

  const log = await request(app).get(`${url}/activity`).set(owner.auth);
  expect(log.body.items.map((row) => row.newValue)).not.toContain('Second');
});

test('last owner cannot be demoted', async () => {
  const res = await request(app)
    .patch(`${base}/members/${owner.id}`)
    .set(owner.auth)
    .send({ role: 'member' });
  expect(res.status).toBe(409);
});
