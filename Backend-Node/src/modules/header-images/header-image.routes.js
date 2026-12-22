const { Router } = require('express');
const router = Router();
const ctrl = require('./header-image.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');

const adminOnly = [authenticate, requireAdmin];

router.get('/header-images', ctrl.index);
router.post('/header-images', adminOnly, ctrl.store);
router.get('/header-images/:id', ctrl.show);
router.put('/header-images/:id', adminOnly, ctrl.update);
router.delete('/header-images/:id', adminOnly, ctrl.destroy);
router.post('/header-images/reorder', adminOnly, ctrl.reorder);

module.exports = router;
