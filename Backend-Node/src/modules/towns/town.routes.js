const { Router } = require('express');
const router = Router();
const ctrl = require('./town.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');

router.get('/towns', ctrl.index);
router.post('/towns', authenticate, requireAdmin, ctrl.store);
router.get('/towns/:id', ctrl.show);
router.put('/towns/:id', authenticate, requireAdmin, ctrl.update);
router.delete('/towns/:id', authenticate, requireAdmin, ctrl.destroy);

// Laravel puts get-towns under auth:sanctum
router.get('/get-towns', authenticate, ctrl.index);

module.exports = router;
