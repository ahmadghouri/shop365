const { Router } = require('express');
const router = Router();
const ctrl = require('./rider-application.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireAdmin } = require('../../middleware/role.middleware');
const { cloudinaryUpload } = require('../../middleware/cloudinary-upload.middleware');

// Accept the four document/photo images alongside the form fields.
const uploadFields = cloudinaryUpload.fields([
  { name: 'cnic_front_image', maxCount: 1 },
  { name: 'cnic_back_image', maxCount: 1 },
  { name: 'photo_image', maxCount: 1 },
  { name: 'vehicle_image', maxCount: 1 },
]);

// Public application from the rider app (no login required).
router.post('/rider-applications/public', uploadFields, ctrl.storePublic);
router.post('/rider-applications', authenticate, uploadFields, ctrl.store);
router.get('/rider-applications/me', authenticate, ctrl.myApplication);
router.post('/rider-applications/reupload', authenticate, uploadFields, ctrl.reupload);
// Every applicant's CNIC, phone and documents: admin only.
router.get('/rider-applications', authenticate, requireAdmin, ctrl.index);

module.exports = router;
