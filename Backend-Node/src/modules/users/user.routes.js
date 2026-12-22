const { Router } = require('express');
const router = Router();
const ctrl = require('./user.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');
const { requireSelfOrAdmin } = require('../../middleware/ownership.middleware');
const { cloudinaryUpload } = require('../../middleware/cloudinary-upload.middleware');

// Laravel: GET /refreshUser (under auth)
router.get('/refreshUser', authenticate, ctrl.refreshUser);
router.post('/push-token', authenticate, ctrl.registerPushToken);

// Laravel: PUT /update/{id}
router.put('/update/:id', authenticate, requireSelfOrAdmin, ctrl.updateUser);

// Upload a profile avatar to Cloudinary and persist the URL
router.put('/update/:id/avatar', authenticate, requireSelfOrAdmin, cloudinaryUpload.single('image'), ctrl.uploadAvatar);

// Laravel: DELETE /users/cleanup
router.delete('/users/cleanup', authenticate, requireAdmin, ctrl.deleteUsers);

module.exports = router;
