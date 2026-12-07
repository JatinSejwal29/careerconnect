const router = require('express').Router();
const c = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const validateId = require('../middleware/validateId');

router.use(protect);
router.get('/', c.list);
router.patch('/read-all', c.markAllRead);
router.patch('/:id/read', validateId('id'), c.markRead);
router.delete('/:id', validateId('id'), c.remove);

module.exports = router;
