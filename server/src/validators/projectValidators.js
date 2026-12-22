const { z } = require('zod');

const createProjectSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(100),
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,6}$/, 'Key must be 2 to 6 letters'),
    description: z.string().trim().max(1000).optional(),
  }),
};

const updateProjectSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(1000).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
};

const projectParams = z.object({
  workspaceId: z.uuid(),
  projectId: z.uuid(),
});

module.exports = { createProjectSchema, updateProjectSchema, projectParams };
