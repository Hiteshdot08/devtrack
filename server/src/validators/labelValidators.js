const { z } = require('zod');

const createLabelSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(30),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex value like #1a2b3c')
      .default('#6b7280'),
  }),
};

const labelParams = z.object({
  workspaceId: z.uuid(),
  labelId: z.uuid(),
});

module.exports = { createLabelSchema, labelParams };
