const { Router } = require('express');
const router = Router();
const ctrl = require('./household.controller');
const { authenticate } = require('../../middleware/auth.middleware');

router.put('/update/household', authenticate, ctrl.update);

module.exports = router;
