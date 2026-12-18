const { Router } = require('express');
const router = Router();
const ctrl = require('./referral.controller');
const { authenticate } = require('../../middleware/auth.middleware');

router.get('/referrals/me', authenticate, ctrl.me);
// Public: used by the signup form and the invite link page
router.get('/referrals/check/:code', ctrl.check);

module.exports = router;
