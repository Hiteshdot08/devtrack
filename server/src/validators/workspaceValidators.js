const { z } = require('zod');

const email = z.string().trim().toLowerCase().pipe(z.email());

const assignableRole = z.enum(['admin', 'member', 'viewer']);

const createWorkspaceSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(60),
  }),
};

const addMemberSchema = {
  body: z.object({
    email,
    role: assignableRole.default('member'),
  }),
};

const changeRoleSchema = {
  body: z.object({
    role: z.enum(['owner', 'admin', 'member', 'viewer']),
  }),
};

const workspaceParams = z.object({
  workspaceId: z.uuid(),
});

const memberParams = z.object({
  workspaceId: z.uuid(),
  userId: z.uuid(),
});

module.exports = {
  createWorkspaceSchema,
  addMemberSchema,
  changeRoleSchema,
  workspaceParams,
  memberParams,
};
