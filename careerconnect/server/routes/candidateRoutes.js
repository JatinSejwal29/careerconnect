const router = require('express').Router();
const c = require('../controllers/candidateController');
const { protect, authorize } = require('../middleware/auth');
const validateId = require('../middleware/validateId');
const { pdfUpload, verifyPdfSignature } = require('../middleware/upload');

router.use(protect);
router.get('/me/profile', authorize('candidate'), c.getMyProfile);
router.put('/me/profile', authorize('candidate'), c.updateMyProfile);
router.post('/me/resume', authorize('candidate'), pdfUpload, verifyPdfSignature, c.uploadResume);
router.delete('/me/resume', authorize('candidate'), c.deleteResume);
router.get('/:userId', authorize('employer', 'admin'), validateId('userId'), c.getCandidate);

module.exports = router;
