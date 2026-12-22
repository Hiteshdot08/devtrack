const express = require('express');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { loadWorkspaceMember, requireRole } = require('../middleware/workspace');
const { createLabelSchema, labelParams } = require('../validators/labelValidators');
const label = require('../controllers/labelController');

const router = express.Router({ mergeParams: true });

router.use(requireAuth, loadWorkspaceMember);

router.get('/labels', requireRole('viewer'), label.listLabels);

router.post('/labels', requireRole('member'), validate(createLabelSchema), label.createLabel);

router.delete(
  '/labels/:labelId',
  requireRole('admin'),
  validate({ params: labelParams }),
  label.deleteLabel
);

module.exports = router;
