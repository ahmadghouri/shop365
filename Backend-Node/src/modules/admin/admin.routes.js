const { Router } = require('express');
const router = Router();
const ctrl = require('./admin.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');
const { validate } = require('../../middleware/validation.middleware');
const referralCtrl = require('../referrals/referral.controller');
const { settingsSchema } = require('../referrals/referral.validation');

// All admin routes under /admin prefix with auth + admin middleware
router.use(authenticate, requireAdmin);

router.post('/create-voucher', ctrl.createVoucher);
router.get('/get-voucher', ctrl.getVoucher);
router.delete('/voucher/:id/delete', ctrl.deleteVoucher);
router.get('/business-orders/:id', ctrl.superAdminOrders);
router.get('/grocery-users', ctrl.getGroceryUsers);
router.get('/business-stats', ctrl.getBusinessStats);
router.post('/providers', ctrl.createProvider);
router.post('/createAdmins', ctrl.createTownAdmin);
router.get('/internship-applications', ctrl.internshipApplications);
router.get('/rider-applications', ctrl.riderApplications);
router.get('/rider-applications/:id', ctrl.riderApplicationShow);
router.put('/rider-applications/:id/status', ctrl.updateRiderApplicationStatus);
router.put('/rider-applications/:id/document', ctrl.updateRiderDocumentStatus);
router.put('/rider-applications/:id/message', ctrl.updateRiderApplicationMessage);
router.get('/users/previous-two-days', ctrl.usersPreviousTwoDays);
router.get('/users', ctrl.usersIndex);
router.get('/users/:id', ctrl.usersShow);
router.delete('/users/:id', ctrl.usersDestroy);
router.get('/vendors', ctrl.getVendors);
// Deliveries dropped by riders that need a decision
router.get('/rider-cancellations', ctrl.riderCancellations);
router.put('/orders/:id/cancel', ctrl.adminCancelOrder);
router.put('/orders/:id/send-to-platform', ctrl.adminSendToPlatform);
router.put('/admins/:id', ctrl.updateAdmin);
// Invite-a-friend rewards
router.get('/referrals', referralCtrl.adminList);
router.get('/referral-settings', referralCtrl.getSettings);
router.put('/referral-settings', validate(settingsSchema), referralCtrl.updateSettings);

// Grocery POS: the admin only switches it on or off per provider; the provider connects it
const posAdmin = require('../pos-integration/pos-admin.controller');
router.get('/providers/:businessId/pos', posAdmin.adminShow);
router.put('/providers/:businessId/pos', posAdmin.adminSetAllowed);

module.exports = router;
