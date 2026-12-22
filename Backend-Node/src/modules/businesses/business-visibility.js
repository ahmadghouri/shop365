const Business = require('./business.model');

/**
 * Shops the admin set to "inactive" are hidden from customers (lists, search,
 * shop page). The admin, and the shop's own staff, still see them.
 */
const VISIBLE = { status: { $ne: 'inactive' } };

const isAdmin = (user) => user?.role === 'admin';

/** May this signed-in user (or guest) see this shop even when it is inactive? */
function canSeeInactive(user, businessId) {
  if (isAdmin(user)) return true;
  return user?.role === 'restaurant_admin' && !!user.business_id && String(user.business_id) === String(businessId);
}

/** Ids of inactive shops, to leave their products out of public lists. */
function inactiveBusinessIds() {
  return Business.distinct('_id', { status: 'inactive' });
}

module.exports = { VISIBLE, isAdmin, canSeeInactive, inactiveBusinessIds };
