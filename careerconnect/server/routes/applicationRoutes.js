const router = require('express').Router();
const c = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/auth');
const validateId = require('../middleware/validateId');

router.use(protect);
router.get('/mine', authorize('candidate'), c.myApplications);
router.get('/:id', validateId('id'), c.getApplication);
router.patch('/:id/status', authorize('employer'), validateId('id'), c.updateStatus);
router.post('/:id/notes', authorize('employer'), validateId('id'), c.addNote);

module.exports = router;
