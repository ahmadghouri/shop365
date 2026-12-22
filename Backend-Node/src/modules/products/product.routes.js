const { Router } = require('express');
const router = Router();
const ctrl = require('./product.controller');
const { upload } = require('../../middleware/upload.middleware');
const { authenticate } = require('../../middleware/auth.middleware');
const { optionalAuth } = require('../../middleware/optional-auth.middleware');
const { requireAdmin, requireRestaurantAdmin } = require('../../middleware/role.middleware');
const {
  requireProductOwner,
  requireOwnerOfNamedBusiness,
} = require('../../middleware/ownership.middleware');

// Writes: admin, or the provider that owns the product's business (or its parent).
const providerOrAdmin = [authenticate, requireRestaurantAdmin];

// Laravel: Route::apiResource('/products', ProductController::class);
router.get('/categories/:categoryId/products', ctrl.categoryProducts);
router.get('/products', optionalAuth, ctrl.index);
router.post('/products', providerOrAdmin, requireOwnerOfNamedBusiness, ctrl.store);
router.get('/products/:id', optionalAuth, ctrl.show);
router.put(
  '/products/:id',
  providerOrAdmin,
  requireProductOwner,
  upload.single('image'),
  ctrl.update
);
router.delete('/products/:id', providerOrAdmin, requireProductOwner, ctrl.destroy);

// Additional product routes matching Laravel
router.post('/product/:id/status', providerOrAdmin, requireProductOwner, ctrl.updateStatus);
router.get('/all-products/:businessId', ctrl.businessProducts);
router.get('/all-products/:businessId/admin', ctrl.businessAdminsProducts);
router.get('/random-products', ctrl.randomProductsByBusiness);
router.get('/business/:businessId/products', ctrl.businessProductsDiscount);
router.get('/businessTypes/:businessId', ctrl.businessProductsTypes);
router.get('/products/:businessId/filtered', ctrl.businessProductsFiltered);
router.post(
  '/update-grocery-business-id',
  authenticate,
  requireAdmin,
  ctrl.updateGroceryBusinessId
);
router.delete(
  '/delete-products/:businessId',
  authenticate,
  requireAdmin,
  ctrl.deleteTodayProductsByBusinessId
);

module.exports = router;
