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

    const businesses = await Business.aggregate([
      ...(match ? [{ $match: match }] : []),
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
    const businesses = await Business.find({ parent_id: req.params.businessId });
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
  store,
  show,
  catalog,
  update,
  showOwn,
  updateOwn,
  destroy,
  getChildBusiness,
  getBusinessStats,
  getNumber,
};
