const { Router } = require('express');
const router = Router();
const ctrl = require('./feedback.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');
const { validate } = require('../../middleware/validation.middleware');
const { createSchema, adminUpdateSchema } = require('./feedback.validation');

// Customer app: "Help & Feedback" page
router.post('/feedback', authenticate, validate(createSchema), ctrl.store);
router.get('/feedback/mine', authenticate, ctrl.mine);

// Admin panel
router.get('/admin/feedback', authenticate, requireAdmin, ctrl.adminList);
router.put('/admin/feedback/:id', authenticate, requireAdmin, validate(adminUpdateSchema), ctrl.adminUpdate);

module.exports = router;
