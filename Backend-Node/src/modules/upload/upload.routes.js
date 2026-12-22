const { Router } = require('express');
const router = Router();
const ctrl = require('./upload.controller');
const { authenticate } = require('../../middleware/auth.middleware');
// Any signed-in user: admins, providers and customers (payment screenshots) upload images.
const { cloudinaryUpload } = require('../../middleware/cloudinary-upload.middleware');

router.post('/upload/image', authenticate, cloudinaryUpload.single('image'), ctrl.uploadImage);
router.post('/upload/images', authenticate, cloudinaryUpload.array('images', 10), ctrl.uploadImages);

module.exports = router;
