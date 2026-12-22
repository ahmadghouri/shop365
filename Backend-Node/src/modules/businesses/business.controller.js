const mongoose = require('mongoose');
const Business = require('./business.model');
const Category = require('../categories/category.model');
const Product = require('../products/product.model');
const Review = require('../reviews/review.model');
const Cart = require('../cart/cart.model');
const User = require('../users/user.model');
const { successResponse } = require('../../utils/api-response');
const { getPaginationParams, paginateResponse } = require('../../utils/pagination');
const { withProductFilters, pageParams, pageMeta, cleanTypes } = require('../../utils/product-pages');
const { VISIBLE, isAdmin, canSeeInactive } = require('./business-visibility');

const NOT_AVAILABLE = { message: 'This shop is not available right now' };
const { closedShopInfo } = require('./shop-hours');

/**
 * GET /business/closed-check?ids=a,b → { shops: [...] } — which of these shops
 * can't take an order now (same rule as placing an order). Used by the cart
 * and checkout to warn early.
 */
async function closedCheck(req, res, next) {
  try {
    const ids = String(req.query.ids || '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => mongoose.isValidObjectId(id))
      .slice(0, 50);
    if (!ids.length) return successResponse(res, { shops: [] }, 'Closed shops');
    const businesses = await Business.find({ _id: { $in: ids } })
      .select('name status is_closed opening_time closing_time')
      .lean();
    const shops = businesses.map((b) => closedShopInfo(b)).filter(Boolean);
    successResponse(res, { shops }, 'Closed shops');
  } catch (error) {
    next(error);
  }
}

async function index(req, res, next) {
  try {
    // Optionally filter providers by category. Mirror the products endpoint:
    // match on category_id, and fall back to legacy providers that only have
    // the matching `type` string (category_id unset).
    let match = null;
    if (req.query.category_id && mongoose.isValidObjectId(req.query.category_id)) {
      const catId = new mongoose.Types.ObjectId(req.query.category_id);
      const category = await Category.findById(catId).select('name');
      match = {
        $or: [
          { category_id: catId },
          ...(category?.name ? [{ category_id: null, type: category.name }] : []),
        ],
      };
    } else if (req.query.type) {
      match = { type: req.query.type };
    }

    // Inactive shops are hidden from customers; the admin panel asks for them.
    const showInactive = req.query.include_inactive === 'true' && isAdmin(req.user);
    const businesses = await Business.aggregate([
      ...(match ? [{ $match: match }] : []),
      ...(showInactive ? [] : [{ $match: VISIBLE }]),
      {
        $lookup: {
          from: 'reviews',
          localField: '_id',
          foreignField: 'business_id',
          as: 'reviews',
        },
      },
      {
        $addFields: {
          id: { $toString: '$_id' },
          reviews_count: { $size: '$reviews' },
          reviews_avg_rating: {
            $cond: [{ $gt: [{ $size: '$reviews' }, 0] }, { $avg: '$reviews.rating' }, 0],
          },
        },
      },
      { $project: { reviews: 0, __v: 0 } },
      { $sort: { discount: -1, reviews_count: -1, reviews_avg_rating: -1, createdAt: 1 } },
    ]);
    successResponse(res, businesses, 'All the businesses');
  } catch (error) {
    next(error);
  }
}

async function store(req, res, next) {
  try {
    const data = { ...req.body };
    if (!data.parent_id || data.parent_id === '') delete data.parent_id;
    if (!data.image || typeof data.image === 'object') delete data.image;

    if (data.category_id) {
      if (!mongoose.isValidObjectId(data.category_id)) {
        return res
          .status(422)
          .json({ status: false, message: 'Please select a valid provider type' });
      }
      const category = await Category.findOne({ _id: data.category_id, status: 'active' });
      if (!category) {
        return res
          .status(422)
          .json({ status: false, message: 'Selected provider type is not available' });
      }
      data.type = category.name;
    }

    const business = await Business.create(data);
    successResponse(res, business, 'Business added successfully');
  } catch (error) {
    next(error);
  }
}

async function show(req, res, next) {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) return res.status(404).json({ message: 'Business not found' });
    if (business.status === 'inactive' && !canSeeInactive(req.user, business._id)) {
      return res.status(404).json(NOT_AVAILABLE);
    }
    // ?products=0 → shop info only (the app loads products page by page from
    // /business/:id/catalog). Without it the full list is returned, as before.
    const products = req.query.products === '0'
      ? []
      : await Product.find({ business_id: req.params.id, is_active: true, deleted_at: null });
    const reviewStats = await Review.aggregate([
      { $match: { business_id: business._id } },
      { $group: { _id: null, avg_rating: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    const businessObj = business.toJSON();
    businessObj.products = products;
    businessObj.reviews_count = reviewStats.length > 0 ? reviewStats[0].count : 0;
    businessObj.reviews_avg_rating = reviewStats.length > 0 ? reviewStats[0].avg_rating : 0;
    successResponse(res, businessObj, 'Business', 201);
  } catch (error) {
    next(error);
  }
}

/**
 * A shop's products, one page at a time: ?page=1&per_page=20&type=&search=
 * → { types, products, pagination }
 */
async function catalog(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(422).json({ message: 'Invalid shop id' });
    }
    const shop = await Business.findById(req.params.id).select('status').lean();
    if (shop?.status === 'inactive' && !canSeeInactive(req.user, shop._id)) {
      return res.status(404).json(NOT_AVAILABLE);
    }
    const base = { business_id: req.params.id, is_active: true, deleted_at: null, type: { $ne: 'easy_buy' } };
    const filter = withProductFilters(base, req.query);
    const paging = pageParams({ page: 1, ...req.query });
    const [types, products, total] = await Promise.all([
      Product.distinct('type', base).then(cleanTypes),
      Product.find(filter).sort({ createdAt: -1, _id: -1 }).skip(paging.skip).limit(paging.perPage),
      Product.countDocuments(filter),
    ]);
    successResponse(res, { types, products, pagination: pageMeta(paging, total) }, 'Shop products');
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) return res.status(404).json({ message: 'Business not found' });

    if (req.body.name !== undefined) business.name = String(req.body.name).trim();
    if (req.body.category_id !== undefined) {
      if (!mongoose.isValidObjectId(req.body.category_id)) {
        return res.status(422).json({ message: 'Please select a valid provider type' });
      }
      const category = await Category.findOne({ _id: req.body.category_id, status: 'active' });
      if (!category)
        return res.status(422).json({ message: 'Selected provider type is not available' });
      business.category_id = category._id;
      business.type = category.name;
    } else if (req.body.type !== undefined) {
      business.type = String(req.body.type).trim();
    }

    if (req.body.status !== undefined) {
      if (!['active', 'inactive'].includes(req.body.status)) {
        return res.status(422).json({ message: 'Status must be active or inactive' });
      }
      business.status = req.body.status;
    }
    if (req.body.image && typeof req.body.image === 'string') business.image = req.body.image;
    if (req.body.parent_id && req.body.parent_id !== '') business.parent_id = req.body.parent_id;
    else if (req.body.parent_id === '' || req.body.parent_id === null) business.parent_id = null;
    await business.save();
    successResponse(res, business, 'Updated');
  } catch (error) {
    next(error);
  }
}

async function showOwn(req, res, next) {
  try {
    if (!req.user.business_id)
      return res.status(404).json({ message: 'Provider business not found' });
    const business = await Business.findById(req.user.business_id);
    if (!business) return res.status(404).json({ message: 'Provider business not found' });
    successResponse(res, business, 'Provider business retrieved successfully');
  } catch (error) {
    next(error);
  }
}

/** PUT /restaurantAdmin/business/closed { is_closed }: close or reopen the shop right now. */
async function setOwnClosed(req, res, next) {
  try {
    if (typeof req.body?.is_closed !== 'boolean') {
      return res.status(422).json({ message: 'is_closed must be true or false' });
    }
    if (!req.user.business_id)
      return res.status(404).json({ message: 'Provider business not found' });
    const business = await Business.findByIdAndUpdate(
      req.user.business_id,
      { is_closed: req.body.is_closed, closed_at: req.body.is_closed ? new Date() : null },
      { returnDocument: 'after' }
    );
    if (!business) return res.status(404).json({ message: 'Provider business not found' });
    successResponse(res, business, business.is_closed ? 'Shop closed' : 'Shop open again');
  } catch (error) {
    next(error);
  }
}

async function updateOwn(req, res, next) {
  try {
    if (!req.user.business_id)
      return res.status(404).json({ message: 'Provider business not found' });
    const business = await Business.findById(req.user.business_id);
    if (!business) return res.status(404).json({ message: 'Provider business not found' });

    const openingTime = String(req.body.opening_time || '').trim();
    const closingTime = String(req.body.closing_time || '').trim();
    if (!openingTime || !closingTime) {
      return res.status(422).json({ message: 'Opening time and closing time are required' });
    }
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(openingTime) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(closingTime)
    ) {
      return res.status(422).json({ message: 'Opening and closing times must be valid' });
    }
    if (
      req.body.image !== undefined &&
      (typeof req.body.image !== 'string' || !req.body.image.trim())
    ) {
      return res.status(422).json({ message: 'Business image is not valid' });
    }

    business.opening_time = openingTime;
    business.closing_time = closingTime;
    if (req.body.image) business.image = req.body.image.trim();

    for (const field of ['minimum_order', 'delivery_fee']) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        const value = Number(req.body[field]);
        if (!Number.isFinite(value) || value < 0) {
          return res.status(422).json({ message: `${field} must be a non-negative number` });
        }
        business[field] = value;
      }
    }

    // Delivery area for the business's own riders. Orders outside it go to
    // platform riders. Send nulls / empty values to clear.
    const has = (k) => Object.prototype.hasOwnProperty.call(req.body, k);
    if (has('latitude') || has('longitude')) {
      const empty = (v) => v === null || v === undefined || String(v).trim() === '';
      if (empty(req.body.latitude) && empty(req.body.longitude)) {
        business.location = { latitude: null, longitude: null };
      } else {
        const lat = Number(req.body.latitude);
        const lng = Number(req.body.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
          return res.status(422).json({ message: 'Location must have a valid latitude and longitude' });
        }
        business.location = { latitude: lat, longitude: lng };
      }
    }
    if (has('rider_radius_km')) {
      const raw = req.body.rider_radius_km;
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        business.rider_radius_km = null;
      } else {
        const km = Number(raw);
        if (!Number.isFinite(km) || km <= 0 || km > 200) {
          return res.status(422).json({ message: 'Rider radius must be between 0 and 200 km' });
        }
        business.rider_radius_km = km;
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'delivery_time')) {
      const dt = String(req.body.delivery_time ?? '').trim();
      business.delivery_time = dt || null;
    }

    await business.save();
    successResponse(res, business, 'Business settings updated successfully');
  } catch (error) {
    next(error);
  }
}

async function destroy(req, res, next) {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) return res.status(404).json({ message: 'Business not found' });
    await Product.updateMany({ business_id: business._id }, { deleted_at: new Date() });
    await User.updateMany({ business_id: business._id }, { deleted_at: new Date() });
    await Business.findByIdAndDelete(req.params.id);
    successResponse(res, null, 'Deleted Successfully');
  } catch (error) {
    next(error);
  }
}

async function getChildBusiness(req, res, next) {
  try {
    const filter = { parent_id: req.params.businessId };
    if (!canSeeInactive(req.user, req.params.businessId)) Object.assign(filter, VISIBLE);
    const businesses = await Business.find(filter);
    successResponse(res, businesses, 'Sub-businesses retrieved successfully');
  } catch (error) {
    next(error);
  }
}

async function getBusinessStats(req, res, next) {
  try {
    const businesses = await Business.find();
    successResponse(
      res,
      { stats: { totalBusinesses: businesses.length } },
      'Stats retrieved successfully'
    );
  } catch (error) {
    next(error);
  }
}

async function getNumber(req, res, next) {
  try {
    const user = await User.findById(req.params.businessId);
    if (!user) return res.status(404).json({ status: false, message: 'User not found' });
    const business = await Business.findById(user.business_id);
    successResponse(res, { business }, 'Business retrieved successfully');
  } catch (error) {
    next(error);
  }
}

module.exports = {
  index,
  closedCheck,
  store,
  show,
  catalog,
  update,
  showOwn,
  updateOwn,
  setOwnClosed,
  destroy,
  getChildBusiness,
  getBusinessStats,
  getNumber,
};
