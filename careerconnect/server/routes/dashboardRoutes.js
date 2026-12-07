const router = require('express').Router();
const { dashboard } = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', protect, authorize('candidate', 'employer'), dashboard);

module.exports = router;
