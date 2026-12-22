const express = require('express');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { loadWorkspaceMember, requireRole } = require('../middleware/workspace');
const {
  createProjectSchema,
  updateProjectSchema,
  projectParams,
} = require('../validators/projectValidators');
const project = require('../controllers/projectController');

const router = express.Router({ mergeParams: true });

router.use(requireAuth, loadWorkspaceMember);

router.post('/', requireRole('member'), validate(createProjectSchema), project.createProject);
router.get('/', requireRole('viewer'), project.listProjects);

router.get('/:projectId', requireRole('viewer'), validate({ params: projectParams }), project.getProject);

router.patch(
  '/:projectId',
  requireRole('admin'),
  validate({ ...updateProjectSchema, params: projectParams }),
  project.updateProject
);

router.delete(
  '/:projectId',
  requireRole('admin'),
  validate({ params: projectParams }),
  project.archiveProject
);

router.get(
  '/:projectId/progress',
  requireRole('viewer'),
  validate({ params: projectParams }),
  project.getProgress
);

module.exports = router;
