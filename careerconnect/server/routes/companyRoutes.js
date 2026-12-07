const router = require('express').Router();
const c = require('../controllers/companyController');
const { protect, authorize } = require('../middleware/auth');
const validateId = require('../middleware/validateId');
const { imageUpload, requireImage } = require('../middleware/upload');

router.get('/me', protect, authorize('employer'), c.getMine);
router.put('/me', protect, authorize('employer'), c.updateMine);
router.post('/me/logo', protect, authorize('employer'), imageUpload, requireImage, c.uploadLogo);
router.get('/:id', validateId('id'), c.getById); // public

module.exports = router;
