const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { listMyIssues } = require('../controllers/meController');

const router = express.Router();

router.get('/issues', requireAuth, listMyIssues);

module.exports = router;
