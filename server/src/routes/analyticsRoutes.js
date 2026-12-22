const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { loadWorkspaceMember, requireRole } = require('../middleware/workspace');
const analytics = require('../controllers/analyticsController');

const router = express.Router({ mergeParams: true });

router.use(requireAuth, loadWorkspaceMember);

router.get('/analytics/status', requireRole('viewer'), analytics.statusBreakdown);
router.get('/analytics/members', requireRole('viewer'), analytics.memberContribution);
router.get('/analytics/completion', requireRole('viewer'), analytics.completionOverTime);

module.exports = router;
