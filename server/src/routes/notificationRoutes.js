const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/notificationService');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json(await service.listNotifications(req.user.id));
}));

router.post('/read-all', asyncHandler(async (req, res) => {
  await service.markAllRead(req.user.id);
  res.status(204).send();
}));

router.patch('/:id/read', validate({ params: z.object({ id: z.uuid() }) }), asyncHandler(async (req, res) => {
  await service.markRead(req.user.id, req.params.id);
  res.status(204).send();
}));

module.exports = router;
