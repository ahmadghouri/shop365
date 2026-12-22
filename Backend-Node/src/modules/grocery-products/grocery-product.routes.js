const { Router } = require('express');
const router = Router();
const ctrl = require('./grocery-product.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');

router.post('/import-grocery-products', authenticate, requireAdmin, ctrl.storeGroceryProducts);

module.exports = router;
