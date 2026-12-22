const { z } = require('zod');
const { PAGE_SIZE_MAX } = require('../config/constants');

const commentSchema = {
  body: z.object({
    body: z.string().trim().min(1).max(2000),
  }),
};

const listCommentsQuerySchema = {
  query: z.object({
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).optional(),
  }),
};

const commentParams = z.object({
  workspaceId: z.uuid(),
  commentId: z.uuid(),
});

module.exports = { commentSchema, listCommentsQuerySchema, commentParams };
