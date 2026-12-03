const { Router } = require('express');
const router = Router();
const ctrl = require('./order.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin, requireRestaurantAdmin } = require('../../middleware/role.middleware');

// Laravel: Route::prefix('order')->group(function () { ... });
router.post('/order', authenticate, ctrl.placeOrder);
router.get('/order', authenticate, ctrl.viewOrders);

// Shop staff (own orders) or admin; the controller checks the order is theirs
router.put('/orders/:id/status', authenticate, requireRestaurantAdmin, ctrl.updateStatus);
// Customer (own order), that shop's staff, or admin; checked in the controller
router.get('/orders/:id', authenticate, ctrl.show);
router.post('/reorder/:order', authenticate, ctrl.reorder);
router.delete('/orders/delete-all', authenticate, requireAdmin, ctrl.deleteAllOrders);

module.exports = router;
