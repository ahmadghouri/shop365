const { Router } = require('express');
const router = Router();
const ctrl = require('./voucher.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');

router.post('/cart/apply-voucher', authenticate, ctrl.applyVoucher);
// The customer's own vouchers (referral rewards)
router.get('/my-vouchers', authenticate, ctrl.myVouchers);
router.post('/vouchers', authenticate, requireAdmin, ctrl.store);
router.get('/vouchers', authenticate, requireAdmin, ctrl.getVoucher);
router.delete('/vouchers/:id', authenticate, requireAdmin, ctrl.deleteVoucher);
router.get('/vouchers/verify/:code', authenticate, ctrl.verifyCode);

module.exports = router;
