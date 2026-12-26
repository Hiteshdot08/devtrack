const { z } = require('zod');
const { ISSUE_STATUS, ISSUE_PRIORITY, PAGE_SIZE_MAX } = require('../config/constants');

const status = z.enum(ISSUE_STATUS);
const priority = z.enum(ISSUE_PRIORITY);
const dueDate = z.coerce.date();

const createIssueSchema = {
  body: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).optional(),
    priority: priority.optional(),
    status: status.optional(),
    assigneeId: z.uuid().nullable().optional(),
    dueDate: dueDate.nullable().optional(),
    points: z.number().int().min(0).max(100).nullable().optional(),
    labelIds: z.array(z.uuid()).max(20).optional(),
  }),
};

const updateIssueSchema = {
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    priority: priority.optional(),
    status: status.optional(),
    assigneeId: z.uuid().nullable().optional(),
    dueDate: dueDate.nullable().optional(),
    points: z.number().int().min(0).max(100).nullable().optional(),
    labelIds: z.array(z.uuid()).max(20).optional(),
    blockedById: z.uuid().nullable().optional(),
    version: z.number().int().min(1),
  }),
};

const moveIssueSchema = {
  body: z.object({
    status,
    version: z.number().int().min(1),
  }),
};

const listIssuesQuerySchema = {
  query: z.object({
    status: status.optional(),
    assigneeId: z.uuid().optional(),
    priority: priority.optional(),
    labelId: z.uuid().optional(),
    q: z.string().trim().max(100).optional(),
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).optional(),
  }),
};

const issueParams = z.object({
  workspaceId: z.uuid(),
  issueId: z.uuid(),
});

module.exports = {
  createIssueSchema,
  updateIssueSchema,
  moveIssueSchema,
  listIssuesQuerySchema,
  issueParams,
};
