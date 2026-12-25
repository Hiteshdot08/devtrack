const express = require('express');

const authRoutes = require('./authRoutes');
const workspaceRoutes = require('./workspaceRoutes');
const projectRoutes = require('./projectRoutes');
const issueRoutes = require('./issueRoutes');
const commentRoutes = require('./commentRoutes');
const labelRoutes = require('./labelRoutes');
const activityRoutes = require('./activityRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const notificationRoutes = require('./notificationRoutes');

const meRoutes = require('./meRoutes');

const router = express.Router();

router.get('/health', (req, res) => res.json({ ok: true }));

router.use('/auth', authRoutes);
router.use('/me', meRoutes);
router.use('/notifications', notificationRoutes);
router.use('/workspaces', workspaceRoutes);
router.use('/workspaces/:workspaceId/projects', projectRoutes);
router.use('/workspaces/:workspaceId', issueRoutes);
router.use('/workspaces/:workspaceId', commentRoutes);
router.use('/workspaces/:workspaceId', labelRoutes);
router.use('/workspaces/:workspaceId', activityRoutes);
router.use('/workspaces/:workspaceId', analyticsRoutes);

module.exports = router;
