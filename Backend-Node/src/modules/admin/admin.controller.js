const mongoose = require('mongoose');
const User = require('../users/user.model');
const Business = require('../businesses/business.model');
const Category = require('../categories/category.model');
const Order = require('../orders/order.model');
const Voucher = require('../vouchers/voucher.model');
const Internship = require('../internship-applications/internship-application.model');
const RiderApplication = require('../rider-applications/rider-application.model');
const Rider = require('../riders/rider.model');
const OrderItem = require('../orders/order-item.model');
const Product = require('../products/product.model');
const Address = require('../addresses/address.model');
const orderService = require('../orders/order.service');
const { UserRole, OrderStatus } = require('../../common/enums');
const { successResponse } = require('../../utils/api-response');
const { hashPassword } = require('../../utils/password');
const { statsSince } = require('../../utils/stats-period');
const { notifyUser } = require('../../services/socket.service');

async function createVoucher(req, res, next) {
  try {
    const voucher = await Voucher.create(req.body);
    successResponse(res, voucher, 'Voucher created successfully', 201);
  } catch (error) { next(error); }
}

async function getVoucher(req, res, next) {
  try {
    // Shop vouchers only; customers' referral vouchers would flood the list.
    const vouchers = await Voucher.find({ user_id: null }).populate('business_id', 'name').sort({ createdAt: -1 });
    successResponse(res, vouchers, 'Vouchers retrieved successfully');
  } catch (error) { next(error); }
}

async function deleteVoucher(req, res, next) {
  try {
    const voucher = await Voucher.findById(req.params.id);
    if (!voucher) return res.status(404).json({ message: 'Voucher not found' });
    await Voucher.findByIdAndDelete(req.params.id);
    res.json({ message: 'Voucher deleted successfully' });
  } catch (error) { next(error); }
}

async function superAdminOrders(req, res, next) {
  try {
    const orderController = require('../orders/order.controller');
    req.params.businessId = req.params.id;
    await orderController.superAdminOrders(req, res, next);
  } catch (error) { next(error); }
}

/** Customers of the grocery store (every "Grocery" shop), most orders first. Cancelled orders don't count. */
async function getGroceryUsers(req, res, next) {
  try {
    const shopIds = await Business.distinct('_id', { type: /^grocery$/i });
    const productIds = await Product.distinct('_id', { business_id: { $in: shopIds } });
    const orderIds = await OrderItem.distinct('order_id', { product_id: { $in: productIds } });
    const customers = await Order.aggregate([
      { $match: { _id: { $in: orderIds }, status: { $ne: OrderStatus.CANCELLED } } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$user_id', order_count: { $sum: 1 }, address_id: { $first: '$address_id' } } },
      { $sort: { order_count: -1, _id: 1 } },
    ]);
    await Order.populate(customers, [
      { path: '_id', model: User, select: 'name phone_no household_id', populate: { path: 'household_id', populate: { path: 'town_id' } } },
      { path: 'address_id', model: Address },
    ]);
    const users = customers
      .filter((c) => c._id) // account deleted since
      .map(({ _id: user, order_count, address_id: a }) => ({
        id: user._id,
        name: user.name,
        phone_no: user.phone_no,
        order_count,
        // Where the latest order went, else the address of their household.
        household: a
          ? { address: [a.address, a.area].filter(Boolean).join(', '), town: { town_name: a.city } }
          : { address: user.household_id?.address, town: { town_name: user.household_id?.town_id?.town_name } },
      }));
    successResponse(res, users, 'Grocery users retrieved successfully');
  } catch (error) { next(error); }
}

/** Orders and revenue per shop, best sellers first. Cancelled orders don't count. */
async function getBusinessStats(req, res, next) {
  try {
    const since = statsSince(req.query.filter);
    const stats = await Order.aggregate([
      { $match: { status: { $ne: OrderStatus.CANCELLED }, ...(since ? { createdAt: { $gte: since } } : {}) } },
      // An order belongs to one shop: the shop of its products.
      { $lookup: { from: OrderItem.collection.name, localField: '_id', foreignField: 'order_id', as: 'items' } },
      { $lookup: { from: Product.collection.name, localField: 'items.product_id', foreignField: '_id', as: 'products' } },
      { $set: { business_id: { $first: '$products.business_id' } } },
      { $group: { _id: '$business_id', total_revenue: { $sum: '$total_price' }, total_orders: { $sum: 1 } } },
      { $lookup: { from: Business.collection.name, localField: '_id', foreignField: '_id', as: 'business' } },
      { $unwind: '$business' },
      { $sort: { total_revenue: -1, _id: 1 } },
      { $project: { _id: 0, id: '$_id', name: '$business.name', total_revenue: 1, total_orders: 1 } },
    ]);
    successResponse(res, stats, 'Stats retrieved successfully');
  } catch (error) { next(error); }
}

async function createProvider(req, res, next) {
  let business;
  try {
    const name = String(req.body.name || '').trim();
    const phoneNo = String(req.body.phone_no || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const categoryId = req.body.category_id;
    const parentId = req.body.parent_id;

    if (!name || !phoneNo || !email || !password || !categoryId) {
      return res.status(422).json({ status: false, message: 'Name, provider type, phone number, email and password are required' });
    }
    if (password.length < 6) {
      return res.status(422).json({ status: false, message: 'Password must be at least 6 characters' });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(422).json({ status: false, message: 'Please enter a valid email address' });
    }
    if (!mongoose.isValidObjectId(categoryId)) {
      return res.status(422).json({ status: false, message: 'Please select a valid provider type' });
    }

    const category = await Category.findOne({ _id: categoryId, status: 'active' });
    if (!category) {
      return res.status(422).json({ status: false, message: 'Selected provider type is not available' });
    }

    if (parentId) {
      if (!mongoose.isValidObjectId(parentId) || !(await Business.exists({ _id: parentId }))) {
        return res.status(422).json({ status: false, message: 'Selected parent business is not valid' });
      }
    }

    const existingPhone = await User.exists({ phone_no: phoneNo });
    if (existingPhone) {
      return res.status(409).json({ status: false, message: 'This phone number is already registered' });
    }
    const existingEmail = await User.exists({ email });
    if (existingEmail) {
      return res.status(409).json({ status: false, message: 'This email is already registered' });
    }

    business = await Business.create({
      name,
      type: category.name,
      category_id: category._id,
      ...(typeof req.body.image === 'string' && req.body.image ? { image: req.body.image } : {}),
      ...(parentId ? { parent_id: parentId } : {}),
    });

    await User.create({
      name,
      phone_no: phoneNo,
      email,
      password: await hashPassword(password),
      role: UserRole.RESTAURANT_ADMIN,
      business_id: business._id,
    });

    successResponse(res, business, 'Provider and login account created successfully', 201);
  } catch (error) {
    if (business) await Business.findByIdAndDelete(business._id).catch(() => {});
    if (error.code === 11000) {
      return res.status(409).json({ status: false, message: 'Phone number or email is already registered' });
    }
    next(error);
  }
}

async function createTownAdmin(req, res, next) {
  try {
    const adminCtrl = require('../users/admin.controller');
    await adminCtrl.createTownAdmin(req, res, next);
  } catch (error) { next(error); }
}

async function internshipApplications(req, res, next) {
  try {
    const applications = await Internship.find().sort({ createdAt: -1 });
    res.json(applications);
  } catch (error) { next(error); }
}

async function riderApplications(req, res, next) {
  try {
    const applications = await RiderApplication.find()
      .populate('user_id', 'name email phone_no')
      .populate('business_id', 'name')
      .sort({ createdAt: -1 });
    successResponse(res, applications, 'Rider applications');
  } catch (error) { next(error); }
}

async function riderApplicationShow(req, res, next) {
  try {
    const application = await RiderApplication.findById(req.params.id)
      .populate('user_id', 'name email phone_no')
      .populate('business_id', 'name');
    if (!application) return res.status(404).json({ message: 'Application not found' });
    successResponse(res, application, 'Rider application');
  } catch (error) { next(error); }
}

async function updateRiderApplicationStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(422).json({ message: 'Invalid status' });
    }
    const application = await RiderApplication.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).select('+password');
    if (!application) return res.status(404).json({ message: 'Application not found' });

    // Option A: on approval the applicant's own account becomes a RIDER (no
    // separate business/login) and a Rider record is created/linked from the
    // application. Reversing the decision downgrades the user and deactivates
    // the linked rider.
    if (status === 'approved') {
      // Riders are a self-contained collection (no User link). Their initial
      // password is their CNIC, so they can log into the rider app right away.
      // A restaurant-requested rider uses the password the restaurant set.
      let passwordHash = application.password || undefined;
      if (!passwordHash && application.cnic) {
        passwordHash = await hashPassword(String(application.cnic));
      }

      // Map the application's vehicle to the Rider model's enum.
      const vehicleType = /car/i.test(application.vehicle_type || '') ? 'car' : 'bike';

      // Create the Rider record once, or reactivate/refresh it if it exists.
      const riderUpdate = {
        application_id: application._id,
        kind: 'parcel',
        name: application.name,
        phone_no: application.phone_no,
        image: application.photo_image || '',
        cnic: application.cnic,
        vehicle_type: vehicleType,
        vehicle_no: application.vehicle_no || undefined,
        status: 'active',
        deleted_at: null,
      };
      if (passwordHash) riderUpdate.password = passwordHash;
      // Requested by a restaurant → becomes that restaurant's own rider.
      if (application.business_id) riderUpdate.business_id = application.business_id;
      if (application.license_no) riderUpdate.license_no = application.license_no;

      await Rider.findOneAndUpdate(
        { application_id: application._id },
        riderUpdate,
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    } else {
      // Deactivate the linked rider record — an inactive Rider can no longer
      // log into or use the rider app. (Role isn't used for riders anymore.)
      await Rider.updateOne({ application_id: application._id }, { status: 'inactive' });
    }

    // Notify the applicant about the decision (in-app + Expo push).
    if (application.user_id) {
      const notif = {
        approved: {
          title: 'Rider application approved 🎉',
          body: 'Congratulations! You are now an approved rider.',
        },
        rejected: {
          title: 'Rider application update',
          body: 'Your rider application was not approved. Tap for details.',
        },
        pending: {
          title: 'Rider application under review',
          body: 'Your rider application is being reviewed again.',
        },
      }[status];
      if (notif) {
        notifyUser(String(application.user_id), {
          type: 'rider_application',
          ...notif,
          reference_id: application._id,
          reference_type: 'rider_application',
        });
      }
    }

    successResponse(res, application, 'Rider application updated');
  } catch (error) { next(error); }
}

const DOCUMENT_KEYS = ['cnic_front_image', 'cnic_back_image', 'photo_image', 'vehicle_image'];

// Approve / reject a single uploaded document (with an optional note).
async function updateRiderDocumentStatus(req, res, next) {
  try {
    const { doc, status, note } = req.body;
    if (!DOCUMENT_KEYS.includes(doc)) {
      return res.status(422).json({ message: 'Invalid document key' });
    }
    if (!['pending', 'approved', 'rejected', 'resend'].includes(status)) {
      return res.status(422).json({ message: 'Invalid status' });
    }
    const update = {
      [`documents.${doc}.status`]: status,
      [`documents.${doc}.note`]: note || '',
    };
    const application = await RiderApplication.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    if (!application) return res.status(404).json({ message: 'Application not found' });

    // Tell the applicant when a document needs to be re-uploaded.
    if (status === 'resend' && application.user_id) {
      const labels = {
        cnic_front_image: 'CNIC Front',
        cnic_back_image: 'CNIC Back',
        photo_image: 'your photo',
        vehicle_image: 'vehicle photo',
      };
      const label = labels[doc] || 'a document';
      notifyUser(String(application.user_id), {
        type: 'rider_application',
        title: 'Document re-upload requested',
        body: `Please re-upload your ${label}${note ? `: ${note}` : '.'}`,
        reference_id: application._id,
        reference_type: 'rider_application',
      });
    }

    successResponse(res, application, 'Document status updated');
  } catch (error) { next(error); }
}

// Save the admin's free-form message to the applicant.
async function updateRiderApplicationMessage(req, res, next) {
  try {
    const { admin_message } = req.body;
    const application = await RiderApplication.findByIdAndUpdate(
      req.params.id,
      { admin_message: admin_message || '' },
      { new: true }
    );
    if (!application) return res.status(404).json({ message: 'Application not found' });

    // Notify the applicant that they have a new message from admin.
    if (admin_message && admin_message.trim() && application.user_id) {
      notifyUser(String(application.user_id), {
        type: 'rider_application',
        title: 'Message from SHOP365',
        body: admin_message.trim().slice(0, 140),
        reference_id: application._id,
        reference_type: 'rider_application',
      });
    }

    successResponse(res, application, 'Message saved');
  } catch (error) { next(error); }
}

async function usersPreviousTwoDays(req, res, next) {
  try {
    const userController = require('../users/user.controller');
    await userController.usersRegisteredToday(req, res, next);
  } catch (error) { next(error); }
}

async function usersIndex(req, res, next) {
  try {
    const userController = require('../users/user.controller');
    await userController.index(req, res, next);
  } catch (error) { next(error); }
}

async function usersShow(req, res, next) {
  try {
    const userController = require('../users/user.controller');
    await userController.show(req, res, next);
  } catch (error) { next(error); }
}

async function usersDestroy(req, res, next) {
  try {
    const userController = require('../users/user.controller');
    await userController.destroy(req, res, next);
  } catch (error) { next(error); }
}

async function getVendors(req, res, next) {
  try {
    const adminCtrl = require('../users/admin.controller');
    await adminCtrl.getAdmins(req, res, next);
  } catch (error) { next(error); }
}

async function updateAdmin(req, res, next) {
  try {
    const adminCtrl = require('../users/admin.controller');
    await adminCtrl.updateAdmin(req, res, next);
  } catch (error) { next(error); }
}

// ---- Rider cancellations (deliveries a rider dropped) ----

// Recent requests: pending first, then the last few resolved ones.
async function riderCancellations(req, res, next) {
  try {
    const orders = await Order.find({ 'rider_cancel.status': { $in: ['pending', 'resolved'] } })
      .populate('user_id', 'name phone_no')
      .sort({ 'rider_cancel.at': -1 })
      .limit(100);

    const items = await OrderItem.find({ order_id: { $in: orders.map((o) => o._id) } }).populate({
      path: 'product_id',
      select: 'business_id',
      populate: { path: 'business_id', select: 'name' },
    });
    const businessByOrder = {};
    for (const i of items) {
      const b = i.product_id?.business_id;
      if (b && !businessByOrder[i.order_id.toString()]) businessByOrder[i.order_id.toString()] = b;
    }

    const data = orders
      .map((o) => ({
        id: o._id.toString(),
        status: o.status,
        total_price: o.total_price,
        created_at: o.createdAt,
        customer: o.user_id ? { name: o.user_id.name, phone_no: o.user_id.phone_no } : null,
        business: businessByOrder[o._id.toString()]
          ? { id: businessByOrder[o._id.toString()]._id, name: businessByOrder[o._id.toString()].name }
          : null,
        rider_cancel: o.rider_cancel,
      }))
      .sort((a, b) => (a.rider_cancel.status === 'pending' ? 0 : 1) - (b.rider_cancel.status === 'pending' ? 0 : 1));

    successResponse(res, data, 'Rider cancellations');
  } catch (error) { next(error); }
}

// Admin cancels the customer's order (e.g. after a platform rider dropped it).
async function adminCancelOrder(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).select('status');
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (['delivered', 'cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Order is already ${order.status}` });
    }
    const updated = await orderService.updateOrderStatus(req.params.id, 'cancelled');
    successResponse(res, updated, 'Order cancelled');
  } catch (error) { next(error); }
}

// Admin hands the order to platform riders.
async function adminSendToPlatform(req, res, next) {
  try {
    const order = await orderService.sendToPlatform(req.params.id, null, { asAdmin: true });
    successResponse(res, order, 'Order sent to platform riders');
  } catch (error) { next(error); }
}

module.exports = {
  createVoucher, getVoucher, deleteVoucher, superAdminOrders, getGroceryUsers,
  getBusinessStats, createProvider, createTownAdmin, internshipApplications, usersPreviousTwoDays,
  usersIndex, usersShow, usersDestroy, getVendors, updateAdmin,
  riderApplications, riderApplicationShow, updateRiderApplicationStatus,
  updateRiderDocumentStatus, updateRiderApplicationMessage,
  riderCancellations, adminCancelOrder, adminSendToPlatform,
};
