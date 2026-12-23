require('dotenv').config();
const bcrypt = require('bcrypt');
const { prisma } = require('../src/config/db');

const DEMO_EMAIL = 'demo@devtrack.dev';
const DEMO_PASSWORD = 'Demo12345';
const DEMO_SLUG = 'demo-team';

const TITLES = [
  'Set up CI pipeline', 'Design login screen', 'Fix password reset email', 'Add dark mode toggle',
  'Write API docs', 'Optimise board query', 'Add CSV export', 'Fix mobile layout on board',
  'Add due date reminders', 'Review security headers', 'Add issue search', 'Improve empty states',
  'Write onboarding flow', 'Add keyboard shortcuts', 'Fix timezone bug on due dates', 'Add profile page',
  'Set up error monitoring', 'Add toast messages', 'Refactor comment service', 'Add rate limit tests',
  'Create seed data', 'Fix drag and drop on touch', 'Add archive page', 'Update README',
  'Add sprint planning view', 'Fix label colour contrast', 'Add notification bell', 'Load test the API',
  'Add 404 page', 'Deploy to production',
];
const STATUSES = ['todo', 'in_progress', 'in_review', 'done'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const LABELS = [
  { name: 'frontend', color: '#3b82f6' },
  { name: 'backend', color: '#10b981' },
  { name: 'bug', color: '#ef4444' },
];

const daysFromNow = (n) => new Date(Date.now() + n * 86400000);

async function main() {
  await prisma.workspace.deleteMany({ where: { slug: DEMO_SLUG } });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { passwordHash, emailVerified: true },
    create: { email: DEMO_EMAIL, name: 'Demo User', passwordHash, emailVerified: true },
  });

  const workspace = await prisma.workspace.create({
    data: { name: 'Demo Team', slug: DEMO_SLUG, createdBy: user.id },
  });
  await prisma.workspaceMember.create({
    data: { workspaceId: workspace.id, userId: user.id, role: 'owner' },
  });

  const project = await prisma.project.create({
    data: { workspaceId: workspace.id, name: 'Demo Project', key: 'DEMO', description: 'Sample data' },
  });

  const labels = [];
  for (const l of LABELS) {
    labels.push(await prisma.label.create({ data: { workspaceId: workspace.id, ...l } }));
  }

  for (let i = 0; i < TITLES.length; i++) {
    const status = STATUSES[i % 4];
    const issue = await prisma.issue.create({
      data: {
        workspaceId: workspace.id,
        projectId: project.id,
        number: i + 1,
        title: TITLES[i],
        description: 'Demo issue created by the seed script.',
        status,
        priority: PRIORITIES[(i * 3) % 4],
        assigneeId: i % 5 === 0 ? null : user.id,
        reporterId: user.id,
        dueDate: i % 3 === 0 ? null : daysFromNow((i % 10) - 4),
        points: i % 4 === 0 ? null : (i % 5) + 1,
        labels: { create: [{ labelId: labels[i % labels.length].id }] },
      },
    });
    await prisma.activityLog.create({
      data: {
        workspaceId: workspace.id,
        issueId: issue.id,
        actorId: user.id,
        action: 'issue_created',
        field: 'title',
        newValue: issue.title,
      },
    });
  }

  console.log(`Seeded ${TITLES.length} issues in "Demo Team".`);
  console.log(`Log in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
