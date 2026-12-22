const mongoose = require('mongoose');
const Business = require('../modules/businesses/business.model');
const Product = require('../modules/products/product.model');
const { UserRole } = require('../common/enums');

const forbidden = (res) => res.status(403).json({ message: 'You cannot change this business' });

/**
 * "Owner" of a business: an admin, or a restaurant_admin whose business_id is the business or
 * its parent (providers manage their sub-businesses' products too).
 */
async function ownsBusiness(user, businessId) {
  if (user.role === UserRole.ADMIN) return true;
  if (user.role !== UserRole.RESTAURANT_ADMIN || !user.business_id || !businessId) return false;
  if (String(user.business_id) === String(businessId)) return true;
  const business = await Business.findById(businessId).select('parent_id').lean();
  return Boolean(business?.parent_id) && String(business.parent_id) === String(user.business_id);
}

/** For /products/:id and /product/:id/...: the caller must own the product's business. */
async function requireProductOwner(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Product not found' });
    }
    const product = await Product.findById(req.params.id).select('business_id').lean();
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (!(await ownsBusiness(req.user, product.business_id))) return forbidden(res);
    return next();
  } catch (error) {
    return next(error);
  }
}

/** For POST /products, which names its business by `business` (the business name). */
async function requireOwnerOfNamedBusiness(req, res, next) {
  try {
    if (req.user.role === UserRole.ADMIN) return next();
    const business = await Business.findOne({ name: req.body?.business }).select('_id').lean();
    if (!business) return res.status(404).json({ message: 'Business not found' });
    if (!(await ownsBusiness(req.user, business._id))) return forbidden(res);
    return next();
  } catch (error) {
    return next(error);
  }
}

/** For /update/:id...: only the user themselves, or an admin. */
function requireSelfOrAdmin(req, res, next) {
  if (req.user.role === UserRole.ADMIN || String(req.user._id) === String(req.params.id)) {
    return next();
  }
  return res.status(403).json({ message: 'You can only change your own account' });
}

module.exports = {
  ownsBusiness,
  requireProductOwner,
  requireOwnerOfNamedBusiness,
  requireSelfOrAdmin,
};
