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
  return { Authorization: `Bearer ${signAccessToken(user.id)}` };
}

let alice;
let bob;
let aliceWs;
let bobWs;
let issueId;

beforeAll(async () => {
  alice = await createUser('alice');
  bob = await createUser('bob');

  const ws = await request(app).post('/api/workspaces').set(alice).send({ name: 'Alice Team' });
  aliceWs = ws.body.workspace.id;

  const other = await request(app).post('/api/workspaces').set(bob).send({ name: 'Bob Team' });
  bobWs = other.body.workspace.id;

  const project = await request(app)
    .post(`/api/workspaces/${aliceWs}/projects`)
    .set(alice)
    .send({ name: 'Secret', key: 'SEC' });

  const issue = await request(app)
    .post(`/api/workspaces/${aliceWs}/projects/${project.body.project.id}/issues`)
    .set(alice)
    .send({ title: 'Private issue' });
  issueId = issue.body.issue.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

test('outsider cannot read or edit another workspace', async () => {
  const url = `/api/workspaces/${aliceWs}`;

  expect((await request(app).get(url).set(bob)).status).toBe(404);
  expect((await request(app).get(`${url}/issues/${issueId}`).set(bob)).status).toBe(404);

  const edit = await request(app)
    .patch(`${url}/issues/${issueId}`)
    .set(bob)
    .send({ title: 'hacked', version: 1 });
  expect(edit.status).toBe(404);
});

test('issue id cannot be reached through your own workspace', async () => {
  const res = await request(app).get(`/api/workspaces/${bobWs}/issues/${issueId}`).set(bob);
  expect(res.status).toBe(404);
});
