const { Router } = require('express');
const router = Router();
const ctrl = require('./complaint.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');

router.get('/complaints', authenticate, requireAdmin, ctrl.index);
router.post('/complaints', authenticate, ctrl.store);
router.get('/complaints/:id', ctrl.show);
router.put('/complaints/:id', authenticate, requireAdmin, ctrl.update);
router.delete('/complaints/:id', authenticate, requireAdmin, ctrl.destroy);

module.exports = router;
