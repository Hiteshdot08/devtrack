jest.setTimeout(20000);

const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../app');
const { prisma } = require('../config/db');
const { hashOtp } = require('../utils/otp');

afterAll(async () => {
  await prisma.$disconnect();
});

test('password reset needs the right code, which works only once', async () => {
  const email = `reset-${Date.now()}@test.local`;
  await prisma.user.create({
    data: { name: 'Reset', email, emailVerified: true, passwordHash: await bcrypt.hash('OldPass123', 4) },
  });
  await prisma.otp.create({
    data: { email, purpose: 'reset', codeHash: await hashOtp('123456'), expiresAt: new Date(Date.now() + 60000) },
  });
  const post = (path, body) => request(app).post(`/api/auth/${path}`).send({ email, ...body });

  await post('reset-password', { code: '000000', password: 'NewPass123' }).expect(400);
  await post('reset-password', { code: '123456', password: 'NewPass123' }).expect(200);
  await post('reset-password', { code: '123456', password: 'Other1234' }).expect(400);
  await post('login', { password: 'OldPass123' }).expect(401);
  await post('login', { password: 'NewPass123' }).expect(200);
});
