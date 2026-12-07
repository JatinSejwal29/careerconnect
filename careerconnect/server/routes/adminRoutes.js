const router = require('express').Router();
const c = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const validateId = require('../middleware/validateId');

router.use(protect, authorize('admin')); // every admin route requires an admin token

router.get('/stats', c.stats);
router.get('/users', c.listUsers);
router.patch('/users/:id/status', validateId('id'), c.setUserStatus);
router.delete('/users/:id', validateId('id'), c.deleteUser);
router.get('/companies', c.listCompanies);
router.patch('/companies/:id/verify', validateId('id'), c.verifyCompany);
router.delete('/companies/:id', validateId('id'), c.deleteCompany);
router.get('/jobs', c.listJobs);
router.patch('/jobs/:id/publish', validateId('id'), c.setJobPublished);
router.patch('/jobs/:id/dismiss-reports', validateId('id'), c.dismissReports);
router.delete('/jobs/:id', validateId('id'), c.deleteJob);

module.exports = router;
