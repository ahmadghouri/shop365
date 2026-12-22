const { Router } = require('express');
const router = Router();
const ctrl = require('./business.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');
const { optionalAuth } = require('../../middleware/optional-auth.middleware');

// optionalAuth: admins (and a shop's own staff) also see inactive shops
router.get('/business', optionalAuth, ctrl.index);
router.post('/business', authenticate, requireAdmin, ctrl.store);
// Before /business/:id so "closed-check" isn't read as a shop id.
router.get('/business/closed-check', ctrl.closedCheck);
router.get('/business/:id', optionalAuth, ctrl.show);
router.get('/business/:id/catalog', optionalAuth, ctrl.catalog);
router.put('/business/:id', authenticate, requireAdmin, ctrl.update);
router.delete('/business/:id', authenticate, requireAdmin, ctrl.destroy);
router.get('/business/:businessId/sub-businesses', optionalAuth, ctrl.getChildBusiness);
router.get('/getNumber/:businessId', ctrl.getNumber);

module.exports = router;
