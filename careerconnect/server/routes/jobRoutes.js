const router = require('express').Router();
const job = require('../controllers/jobController');
const app = require('../controllers/applicationController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const validateId = require('../middleware/validateId');

router.get('/', job.listJobs);                                                          // public
router.get('/mine/list', protect, authorize('employer'), job.myJobs);                  // must come before '/:id'
router.post('/', protect, authorize('employer'), job.createJob);
router.get('/:id', validateId('id'), optionalAuth, job.getJob);                         // public
router.put('/:id', protect, authorize('employer'), validateId('id'), job.updateJob);
router.patch('/:id/publish', protect, authorize('employer'), validateId('id'), job.togglePublish);
router.delete('/:id', protect, authorize('employer'), validateId('id'), job.deleteJob);
router.post('/:id/report', protect, authorize('candidate', 'employer'), validateId('id'), job.reportJob);

router.post('/:jobId/apply', protect, authorize('candidate'), validateId('jobId'), app.apply);
router.get('/:jobId/applications', protect, authorize('employer'), validateId('jobId'), app.jobApplicants);

module.exports = router;
