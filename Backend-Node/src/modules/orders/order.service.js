const Order = require("./order.model");
const { closedShopInfo } = require("../businesses/shop-hours");
const OrderItem = require("./order-item.model");
const { resolveOptions, unitPrice } = require("./pricing");
const { takeStock, putBack, targetKey, restockCancelledOrder } = require("./order-stock");
const logger = require("../../config/logger");
const Cart = require("../cart/cart.model");
const { MAX_CART_QUANTITY } = require("../cart/cart.rules");
const Product = require("../products/product.model");
const Business = require("../businesses/business.model");
const Voucher = require("../vouchers/voucher.model");
const VoucherUsage = require("../vouchers/voucher-usage.model");
const {
  priceVoucher,
  claimPersonalVoucher,
  releasePersonalVoucher,
} = require("../vouchers/voucher.service");
const { onOrderDelivered } = require("../referrals/referral.service");
const Perscription = require("../perscriptions/perscription.model");
const Address = require("../addresses/address.model");
const User = require("../users/user.model");
const Rider = require("../riders/rider.model");
const { getPaginationParams } = require("../../utils/pagination");
const { statsSince } = require("../../utils/stats-period");
const {
  notifyUser,
  notifyBusinessStaff,
  emitToBusinessStaff,
  refreshRider,
  refreshPlatformPool,
  alertRider,
  alertPlatformRiders,
} = require("../../services/socket.service");

/** Rider-app alert for an order that is waiting for a rider. */
function newOrderAlert(order, shopName) {
  const fee = Number(order.delivery_fee) || 0;
  return {
    title: "New delivery request 🛵",
    body: `${shopName ? `${shopName} · ` : ""}Order #${order._id.toString().slice(-6).toUpperCase()}${fee ? ` · earn Rs ${fee}` : ""}`,
    reference_id: order._id,
    reference_type: "order",
  };
}

// Minutes still expected until delivery, per stage of the order. Used to keep
// `estimated_delivery_at` honest as the order progresses.
const ETA_MINUTES_REMAINING = {
  pending: 45,
  confirmed: 40,
  preparing: 30,
  picked_up: 20,
  out_for_delivery: 12,
};

/**
 * Work out when an order at the given status should arrive.
 * Returns null for terminal statuses, which carry no future ETA.
 * @param {string} status
 * @param {Date} [from]
 * @returns {Date|null}
 */
function estimateDeliveryAt(status, from = new Date()) {
  const minutes = ETA_MINUTES_REMAINING[status];
  if (!minutes) return null;
  return new Date(from.getTime() + minutes * 60 * 1000);
}

/** Great-circle distance in km between two {latitude, longitude} points. */
function distanceKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const hasCoords = (p) =>
  p && typeof p.latitude === "number" && typeof p.longitude === "number";

/**
 * Decide who delivers a new order:
 *  - business has no active riders of its own          → platform
 *  - business set a rider radius, both locations known,
 *    and the customer is farther than that radius       → platform
 *  - otherwise                                          → restaurant (own riders)
 */
async function decideDeliveryMode(business, address) {
  if (!business?._id) return "platform";
  const ownRiders = await Rider.countDocuments({
    business_id: business._id,
    status: "active",
    deleted_at: null,
  });
  if (!ownRiders) return "platform";

  const radius = Number(business.rider_radius_km);
  if (radius > 0 && hasCoords(business.location) && hasCoords(address)) {
    if (distanceKm(business.location, address) > radius) return "platform";
  }
  return "restaurant";
}

/** Product.image_url virtual, for lean() results. */
const productImageUrl = (image) =>
  !image ? "" : /^https?:\/\//.test(image) || image.startsWith("/uploads/") ? image : `/uploads/${image}`;

class OrderService {
  async placeOrder(userId, data) {
    const cartItems = await Cart.find({ user_id: userId }).populate({
      path: "product_id",
      populate: { path: "business_id" },
    });
    if (!cartItems.length) {
      const err = new Error("Cart is empty");
      err.statusCode = 400;
      throw err;
    }

    const { orders, usedItems } = await this.createOrders(userId, cartItems, data, {
      linkPrescription: true,
    });

    // Only the placed items leave the cart; excluded vendors stay for next time
    await Cart.deleteMany({ user_id: userId, _id: { $in: usedItems.map((i) => i._id) } });
    return orders;
  }

  /**
   * Order a monthly package (grocery list). Same pricing, minimum-order and
   * delivery rules as the cart; the list itself is kept for next month and
   * the customer's cart is not touched.
   */
  async placeMonthlyPackageOrder(userId, cardId, data = {}) {
    const MonthlyGroceryCard = require("../monthly-grocery-cards/monthly-grocery-card.model");
    const card = await MonthlyGroceryCard.findOne({ _id: cardId, user_id: userId }).populate({
      path: "items.product_id",
      populate: { path: "business_id" },
    });
    if (!card) {
      throw Object.assign(new Error("Monthly package not found"), { statusCode: 404 });
    }
    const items = card.items
      .filter((i) => i.product_id && i.product_id.business_id)
      .map((i) => ({
        _id: i._id,
        product_id: i.product_id,
        quantity: i.quantity,
        variant: i.variant?.name ? { name: i.variant.name } : undefined,
        extras: [],
      }));
    if (!items.length) {
      throw Object.assign(new Error("This package has no products"), { statusCode: 400 });
    }

    const { orders } = await this.createOrders(
      userId,
      items,
      { ...data, address_id: data.address_id || card.address_id },
      { userTitle: "Monthly package ordered 📦", userBody: `Your "${card.name}" package has been ordered.` },
    );
    return orders;
  }

  /**
   * Turn a list of items ({ _id, product_id (populated with business_id),
   * quantity, variant, extras }) into one order per shop.
   */
  async createOrders(userId, sourceItems, data, opts = {}) {
    const cartItems = sourceItems;
    // Carts saved before quantities were checked may hold 0, negatives or fractions.
    const badItem = cartItems.find(
      (i) => !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > MAX_CART_QUANTITY,
    );
    if (badItem) {
      const title = badItem.product_id?.title || "an item";
      throw Object.assign(
        new Error(`The quantity of ${title} must be a whole number from 1 to ${MAX_CART_QUANTITY}`),
        { statusCode: 422 },
      );
    }
    const excludedIds = new Set(
      (data.excluded_business_ids || []).map((id) => String(id)),
    );

    // Group by business (skip vendors the user chose to exclude for THIS order)
    const groups = {};
    const usedItems = [];
    for (const item of cartItems) {
      const p = item.product_id;
      const bid = (p.business_id?._id || p.business_id).toString();
      if (excludedIds.has(bid)) continue;
      usedItems.push(item);
      if (!groups[bid]) groups[bid] = { items: [], business: p.business_id };
      groups[bid].items.push(item);
    }

    if (!Object.keys(groups).length) {
      const err = new Error("Nothing to place an order for");
      err.statusCode = 400;
      throw err;
    }

    // No orders for shops that are closed (hours or "Close shop now") or that
    // the admin set to inactive. The app shows the details in a popup.
    const closedShops = Object.values(groups)
      .map(({ business }) => closedShopInfo(business))
      .filter(Boolean);
    if (closedShops.length) {
      const names = closedShops.map((s) => s.name).join(", ");
      throw Object.assign(
        new Error(
          closedShops.length === 1
            ? `${names} is closed right now`
            : `These shops are closed right now: ${names}`,
        ),
        { statusCode: 422, errorCode: "SHOP_CLOSED", details: { shops: closedShops } },
      );
    }

    // Validate voucher
    let voucher = null;
    if (data.voucher_code) {
      voucher = await Voucher.findOne({
        code: String(data.voucher_code).trim().toLowerCase(),
        deleted_at: null,
      });
      if (!voucher)
        throw Object.assign(new Error("Invalid voucher code"), {
          statusCode: 400,
        });

      const used = await VoucherUsage.findOne({
        voucher_id: voucher._id,
        user_id: userId,
      });
      if (used)
        throw Object.assign(new Error("Voucher already used"), {
          statusCode: 400,
        });

      if (voucher.expiry_date && new Date(voucher.expiry_date) < new Date()) {
        throw Object.assign(new Error("Voucher has expired"), {
          statusCode: 400,
        });
      }
    }

    // Payment: cash on delivery, or an online transfer with proof.
    const paymentMethod = ["cod", "jazzcash", "meezan"].includes(data.payment_method)
      ? data.payment_method
      : "cod";
    const paymentScreenshot =
      paymentMethod !== "cod" && typeof data.payment_screenshot === "string" && /^https?:\/\//.test(data.payment_screenshot)
        ? data.payment_screenshot
        : null;
    if (paymentMethod !== "cod" && !paymentScreenshot) {
      throw Object.assign(new Error("Please upload a screenshot of your payment."), { statusCode: 400 });
    }

    // Resolve the delivery address chosen at checkout. Fall back to the user's
    // active address so older clients that don't send address_id still work.
    let chosenAddress = null;
    if (data.address_id) {
      chosenAddress = await Address.findOne({
        _id: data.address_id,
        user_id: userId,
      });
    }
    if (!chosenAddress) {
      chosenAddress = await Address.findOne({ user_id: userId, is_active: true });
    }

    // Price every line from the product itself (chosen size + extras), never
    // from prices the client stored in the cart. Throws 400 if a size/extra
    // was removed by the shop since it was added.
    const priced = new Map(); // cart item → { variant, extras, unit }
    for (const group of Object.values(groups)) {
      for (const item of group.items) {
        const options = resolveOptions(item.product_id, item.variant, item.extras);
        priced.set(item, { ...options, unit: unitPrice(item.product_id, options) });
      }
    }
    const lineSubtotal = (items) =>
      items.reduce((s, i) => s + priced.get(i).unit * i.quantity, 0);

    const orders = [];
    // Pass 1: validate all groups before creating anything
    for (const [businessId, group] of Object.entries(groups)) {
      const items = group.items;
      const subtotal = lineSubtotal(items);
      const minimumOrder = Number(group.business?.minimum_order) || 0;
      if (minimumOrder > 0 && subtotal < minimumOrder) {
        throw Object.assign(
          new Error(`Minimum order amount is ${minimumOrder}`),
          { statusCode: 400 },
        );
      }
    }

    // The voucher goes to one shop's order in the cart.
    const isPersonalVoucher = !!voucher?.user_id;
    let voucherFor = null; // { shop, discount }
    if (voucher) {
      const subtotals = {};
      for (const [bid, group] of Object.entries(groups)) subtotals[bid] = lineSubtotal(group.items);
      voucherFor = priceVoucher(voucher, userId, subtotals);
    }

    // Take POS-tracked stock before creating anything: when an item is short this
    // throws 409 and nothing is created (untracked items are not touched).
    const stock = await takeStock(
      [...priced].map(([item, { variant }]) => ({
        product: item.product_id,
        sizeId: variant?.id || null,
        quantity: item.quantity,
      })),
    );
    const stockKeyOf = (item) =>
      targetKey(String(item.product_id._id || item.product_id), priced.get(item).variant?.id);
    const placedKeys = new Set();

    // Claimed before any order exists, so a lost race creates nothing.
    if (isPersonalVoucher) {
      try {
        await claimPersonalVoucher(voucher);
      } catch (error) {
        await putBack(stock.taken);
        throw error;
      }
    }

    // Pass 2: all validations passed — now create orders
    try {
      for (const [businessId, group] of Object.entries(groups)) {
        const items = group.items;
        const subtotal = lineSubtotal(items);
        const deliveryFee = Number(group.business?.delivery_fee) || 0;

        const useVoucher = voucherFor?.shop === businessId;
        const voucherDiscount = useVoucher ? voucherFor.discount : 0;
        if (useVoucher && !isPersonalVoucher) {
          await VoucherUsage.create({ voucher_id: voucher._id, user_id: userId });
        }

        const total =
          Math.max(0, subtotal - voucherDiscount) + deliveryFee;

        const placedAt = new Date();
        const deliveryMode = await decideDeliveryMode(group.business, chosenAddress);
        const order = await Order.create({
          user_id: userId,
          business_id: businessId,
          total_price: total,
          delivery_fee: deliveryFee,
          voucher_id: useVoucher ? voucher._id : undefined,
          voucher_discount: voucherDiscount,
          discount_paid_by: !voucherDiscount ? null : isPersonalVoucher ? "platform" : "shop",
          address_id: chosenAddress?._id || null,
          payment_method: paymentMethod,
          payment_screenshot: paymentScreenshot,
          delivery_mode: deliveryMode,
          estimated_delivery_at: estimateDeliveryAt("pending", placedAt),
          status_history: [{ status: "pending", at: placedAt }],
        }).catch(async (error) => {
          // Give the voucher back unless an earlier order of this batch used it.
          if (isPersonalVoucher && !orders.some((o) => o.voucher_id)) {
            await releasePersonalVoucher(voucher._id);
          }
          throw error;
        });

        await OrderItem.insertMany(
          items.map((i) => {
            const { variant, extras, unit } = priced.get(i);
            return {
              order_id: order._id,
              product_id: i.product_id._id || i.product_id,
              price: unit,
              quantity: i.quantity,
              ...(variant ? { variant } : {}),
              ...(extras.length ? { extras } : {}),
              stock_decremented: stock.keys.has(stockKeyOf(i)),
            };
          }),
        );
        for (const i of items) placedKeys.add(stockKeyOf(i));

        // Link prescription
        const presc = opts.linkPrescription && await Perscription.findOne({
          user_id: userId,
          order_id: { $exists: false },
          status: "pending",
        });
        if (presc) {
          presc.order_id = order._id;
          await presc.save();
        }

        orders.push(order);

        // Tell the shop right away (saved notification + live socket + push).
        const itemCount = items.reduce((s, i) => s + i.quantity, 0);
        notifyBusinessStaff(businessId, {
          type: "new_order",
          title: "New order 🛎️",
          body: `Order #${order._id.toString().slice(-6).toUpperCase()} · ${itemCount} item${itemCount === 1 ? "" : "s"} · Rs ${Math.round(total).toLocaleString()}`,
          reference_id: order._id,
          reference_type: "order",
          metadata: { total: Math.round(total), items: itemCount },
        });

        // Goes straight to the platform pool → tell the platform riders now.
        if (deliveryMode !== "restaurant") {
          alertPlatformRiders(newOrderAlert(order, group.business?.name));
        }
      }
    } catch (error) {
      // Give back the stock of every line whose order was not created.
      await putBack(stock.taken.filter((t) => !placedKeys.has(t.key)));
      throw error;
    }

    // Notify user — one notification for the batch
    notifyUser(userId, {
      type: "order",
      title: opts.userTitle || "Order Placed 🛒",
      body: opts.userBody || `Your order${orders.length > 1 ? "s have" : " has"} been placed and is being prepared.`,
      reference_id: orders[0]._id,
      reference_type: "order",
    });

    return { orders, usedItems };
  }

  async viewOrders(userId) {
    const orders = await Order.find({ user_id: userId })
      .populate({ path: "rider_id", select: "name phone_no image" })
      .sort({ createdAt: -1 })
      .lean();
    // Attach first vendor name per order for the card display
    const orderIds = orders.map((o) => o._id);
    const allItems = await OrderItem.find({ order_id: { $in: orderIds } })
      .populate({
        path: "product_id",
        select: "title image business_id",
        populate: { path: "business_id", select: "name type" },
      })
      .lean();

    const itemsByOrder = {};
    for (const item of allItems) {
      const oid = item.order_id.toString();
      if (!itemsByOrder[oid]) itemsByOrder[oid] = [];
      itemsByOrder[oid].push(item);
    }

    return orders.map((order) => {
      const items = itemsByOrder[order._id.toString()] || [];
      const vendors = [
        ...new Set(
          items.map((i) => i.product_id?.business_id?.name).filter(Boolean),
        ),
      ];
      const r =
        order.rider_id && typeof order.rider_id === "object"
          ? order.rider_id
          : null;
      return {
        ...order,
        vendors,
        // lets the app show cooking or packing while the order is prepared
        business_type: items[0]?.product_id?.business_id?.type || null,
        item_count: items.reduce((s, i) => s + i.quantity, 0),
        // first few products, for the thumbnails on the order card
        previews: items.slice(0, 3).map((i) => ({
          title: i.product_id?.title || "",
          // lean() skips virtuals — same rule as Product.image_url
          image_url: productImageUrl(i.product_id?.image),
        })),
        rider: r
          ? {
              _id: r._id?.toString(),
              name: r.name,
              phone_no: r.phone_no,
              image: r.image || "",
            }
          : null,
        rider_id: r ? r._id?.toString() : null,
      };
    });
  }

  async show(orderId) {
    const order = await Order.findById(orderId)
      .populate({
        path: "items",
        populate: { path: "product_id", populate: { path: "business_id" } },
      })
      .populate("user_id")
      .populate({ path: "rider_id", select: "name phone_no image" })
      .populate({ path: "address_id" });
    if (!order)
      throw Object.assign(new Error("Order not found"), { statusCode: 404 });
    return order;
  }

  async viewRestaurantOrders(businessId, query) {
    const { page, perPage, skip } = getPaginationParams(query);
    const products = await Product.find({
      business_id: businessId,
      deleted_at: null,
    }).select("_id");
    const orderItems = await OrderItem.find({
      product_id: { $in: products.map((p) => p._id) },
    }).select("order_id");
    const orderIds = [
      ...new Set(orderItems.map((oi) => oi.order_id.toString())),
    ];
    const filter = { _id: { $in: orderIds } };
    if (query.status) filter.status = query.status;
    // Admin statistics page: today / week / month
    const since = statsSince(query.filter);
    if (since) filter.createdAt = { $gte: since };

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .skip(skip)
        .limit(perPage)
        .populate({
          path: "user_id",
          populate: { path: "household_id", populate: { path: "town_id" } },
        })
        .populate({ path: "rider_id", select: "name phone_no image" })
        .populate({ path: "address_id" })
        .sort({ createdAt: -1 }),
      Order.countDocuments(filter),
    ]);

    // Laravel-shaped payload the Vue vendor/admin dashboards expect
    const allItems = await OrderItem.find({
      order_id: { $in: orders.map((o) => o._id) },
    }).populate({
      path: "product_id",
      select: "title price image description business_id",
    });
    const itemsByOrder = {};
    for (const item of allItems) {
      const oid = item.order_id.toString();
      if (!itemsByOrder[oid]) itemsByOrder[oid] = [];
      itemsByOrder[oid].push(item);
    }

    const serialized = orders.map((o) => {
      const u = o.user_id || {};
      const h = u.household_id || {};
      const r = o.rider_id || {};
      return {
        id: o._id.toString(),
        created_at: o.createdAt,
        status: o.status,
        total_price: o.total_price,
        delivery_fee: o.delivery_fee || 0,
        // "platform" = Shop365 covers this discount and owes it to the shop
        voucher_discount: o.voucher_discount || 0,
        discount_paid_by: o.discount_paid_by || null,
        delivered_at: o.delivered_at || null,
        rider_id: o.rider_id ? o.rider_id._id.toString() : null,
        // restaurant = own riders, platform = platform rider pool (old orders: null)
        delivery_mode: o.delivery_mode || null,
        // A rider dropped this delivery and it needs a decision
        rider_cancel: o.rider_cancel?.status ? o.rider_cancel : null,
        rider: o.rider_id
          ? {
              id: r._id.toString(),
              name: r.name,
              phone_no: r.phone_no,
              image: r.image || "",
            }
          : null,
        // Address the customer picked at checkout (falls back to household below).
        delivery_address: o.address_id
          ? {
              label: o.address_id.label || "",
              address: o.address_id.address || "",
              street: o.address_id.street || "",
              area: o.address_id.area || "",
              city: o.address_id.city || "",
              latitude: o.address_id.latitude ?? null,
              longitude: o.address_id.longitude ?? null,
            }
          : null,
        user: {
          id: (u._id || "").toString(),
          name: u.name,
          phone_no: u.phone_no,
          household: {
            address: h.address,
            town: { town_name: h.town_id?.town_name || h.town_id },
          },
        },
        items: (itemsByOrder[o._id.toString()] || []).map((i) => ({
          id: i._id.toString(),
          product: i.product_id || null,
          price: i.price,
          quantity: i.quantity,
          variant: i.variant || null,
          extras: i.extras || [],
        })),
      };
    });

    return {
      orders: serialized,
      business_id: businessId.toString(),
      total,
      current_page: page,
      per_page: perPage,
      last_page: Math.ceil(total / perPage),
    };
  }

  /**
   * Changes an order's status and tells everyone involved. Optional `opts` (POS partner
   * API): `from` guards the write atomically to those current statuses of
   * `businessId`'s order (null when nothing matches), `reason` is stored as the
   * cancel reason.
   */
  async updateOrderStatus(orderId, status, opts = {}) {
    const { from, businessId, reason } = opts;
    const changedAt = new Date();
    const update = {
      status,
      // Keep the ETA in step with the stage the order just reached.
      estimated_delivery_at: estimateDeliveryAt(status, changedAt),
      $push: { status_history: { status, at: changedAt } },
    };
    if (status === "delivered") update.delivered_at = changedAt;
    // Cancelling settles any open rider-cancellation request.
    if (status === "cancelled") {
      const current = await Order.findById(orderId).select("rider_cancel");
      if (current?.rider_cancel?.status === "pending") {
        update["rider_cancel.status"] = "resolved";
        update["rider_cancel.resolution"] = "cancelled";
      }
      if (reason !== undefined) update.cancel_reason = reason;
    }

    const options = { returnDocument: "after" };
    const order = from
      ? await Order.findOneAndUpdate(
          { _id: orderId, business_id: businessId, status: { $in: from } },
          update,
          options,
        )
      : await Order.findByIdAndUpdate(orderId, update, options);

    // Every cancel path (provider, admin, POS) puts tracked stock back, once.
    if (order && status === "cancelled") {
      await restockCancelledOrder(order._id).catch((err) =>
        logger.error({ err, order_id: String(order._id) }, "Restock after cancel failed"),
      );
    }

    if (order && status === "delivered") onOrderDelivered(order);
    // Cancelled before delivery → the customer gets a referral voucher back.
    if (
      order &&
      status === "cancelled" &&
      order.discount_paid_by === "platform" &&
      !order.delivered_at
    ) {
      // Unlinking it first makes this happen once, even if the order is
      // cancelled again after the voucher was used on another order.
      const unlinked = await Order.findOneAndUpdate(
        { _id: order._id, voucher_id: { $ne: null } },
        { $unset: { voucher_id: 1 } },
      );
      if (unlinked) await releasePersonalVoucher(unlinked.voucher_id);
    }

    if (order) {
      // Keep every open orders board for this shop in sync (other staff / tabs).
      OrderItem.find({ order_id: order._id })
        .populate({ path: "product_id", select: "business_id", model: Product })
        .lean()
        .then((rows) =>
          emitToBusinessStaff(
            rows.map((r) => r.product_id?.business_id?.toString()).filter(Boolean),
            "order_updated",
            { order_id: String(order._id), status },
          ),
        )
        .catch(() => {});

      // Keep the rider app in step too.
      if (order.rider_id) {
        if (status === "cancelled") {
          alertRider(order.rider_id, {
            title: "Order cancelled ❌",
            body: `Order #${order._id.toString().slice(-6).toUpperCase()} was cancelled. You don't need to deliver it.`,
            reference_id: order._id,
            reference_type: "order",
          });
        } else {
          refreshRider(order.rider_id);
        }
      } else if (order.delivery_mode !== "restaurant") {
        refreshPlatformPool();
      }
    }

    if (order) {
      const messages = {
        confirmed: {
          title: "Order Confirmed ✅",
          body: `Your order #${orderId.toString().slice(-6).toUpperCase()} has been confirmed.`,
        },
        preparing: {
          title: "Order Being Prepared 👨‍🍳",
          body: `Your order #${orderId.toString().slice(-6).toUpperCase()} is now being prepared.`,
        },
        picked_up: {
          title: "Picked Up by Rider 🛵",
          body: `Your order #${orderId.toString().slice(-6).toUpperCase()} has been picked up by the rider.`,
        },
        out_for_delivery: {
          title: "Out for Delivery 🚚",
          body: `Your order #${orderId.toString().slice(-6).toUpperCase()} is on its way!`,
        },
        delivered: {
          title: "Order Delivered ✅",
          body: `Your order #${orderId.toString().slice(-6).toUpperCase()} has been delivered. Enjoy!`,
        },
        cancelled: {
          title: "Order Cancelled",
          body: `Your order #${orderId.toString().slice(-6).toUpperCase()} has been cancelled.`,
        },
      };
      const msg = messages[status];
      if (msg) {
        const type =
          status === "delivered"
            ? "order"
            : status === "cancelled"
              ? "general"
              : "delivery";

        let metadata = undefined;
        try {
          const items = await OrderItem.find({ order_id: order._id })
            .populate({
              path: "product_id",
              select: "business_id",
              model: Product,
            })
            .limit(1);
          if (items.length) {
            const bizId = items[0].product_id?.business_id;
            if (bizId) {
              const biz = await Business.findById(bizId, "type name").lean();
              if (biz)
                metadata = { business_type: biz.type, business_name: biz.name };
            }
          }
        } catch {}

        notifyUser(order.user_id.toString(), {
          type,
          ...msg,
          reference_id: order._id,
          reference_type: "order",
          metadata,
        });
      }
    }

    return order;
  }

  async assignRider(orderId, riderId, businessId) {
    const order = await Order.findById(orderId);
    if (!order)
      throw Object.assign(new Error("Order not found"), { statusCode: 404 });

    // The rider flow starts once the provider marks the order "preparing".
    // Once a rider has picked it up it can't be handed to someone else here.
    if (order.status !== "preparing") {
      throw Object.assign(
        new Error(
          ["picked_up", "out_for_delivery"].includes(order.status)
            ? "A rider has already picked up this order"
            : "Assign a rider only after the order is preparing",
        ),
        { statusCode: 400 },
      );
    }

    const items = await OrderItem.find({ order_id: order._id }).populate({
      path: "product_id",
      select: "business_id",
    });
    const businessIds = [
      ...new Set(
        items.map((i) => i.product_id?.business_id?.toString()).filter(Boolean),
      ),
    ];
    if (!businessIds.includes(String(businessId))) {
      throw Object.assign(new Error("Not authorized for this order"), {
        statusCode: 403,
      });
    }

    const rider = await Rider.findById(riderId);
    if (!rider || rider.business_id?.toString() !== String(businessId)) {
      throw Object.assign(new Error("Rider not found for your business"), {
        statusCode: 400,
      });
    }
    if (rider.status !== "active") {
      throw Object.assign(new Error("This rider is inactive"), {
        statusCode: 400,
      });
    }
    if (rider.is_online === false) {
      throw Object.assign(
        new Error(`${rider.name} is offline right now. Assign another rider.`),
        { statusCode: 400 },
      );
    }

    // A platform rider already took this order — don't pull it away from them.
    if (order.rider_id && String(order.rider_id) !== String(rider._id)) {
      const current = await Rider.findById(order.rider_id).select("business_id");
      if (current && current.business_id?.toString() !== String(businessId)) {
        throw Object.assign(
          new Error("A platform rider has already accepted this order"),
          { statusCode: 409 },
        );
      }
    }

    // One order at a time per rider (including one they accepted but haven't picked up).
    const busy = await Order.findOne({
      _id: { $ne: order._id },
      rider_id: rider._id,
      status: { $in: ["pending", "confirmed", "preparing", "picked_up", "out_for_delivery"] },
    }).select("_id");
    if (busy) {
      throw Object.assign(
        new Error(`${rider.name} is already on a delivery. Assign another rider or wait.`),
        { statusCode: 409 },
      );
    }

    // The status stays "preparing": the rider now heads to the shop and marks
    // "picked up" themselves. One atomic write so a platform rider accepting
    // at the same moment can't be overwritten.
    const set = {
      rider_id: rider._id,
      delivery_mode: "restaurant",
      rider_stage: "accepted",
      rider_accepted_at: new Date(),
    };
    if (order.rider_cancel?.status === "pending") {
      set["rider_cancel.status"] = "resolved";
      set["rider_cancel.resolution"] = "reassigned";
    }
    const previousRider = order.rider_id;
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: "preparing", rider_id: order.rider_id || null },
      { $set: set },
      { new: true },
    );
    if (!updated) {
      throw Object.assign(
        new Error("This order changed just now. Refresh and try again."),
        { statusCode: 409 },
      );
    }

    const shortId = updated._id.toString().slice(-6).toUpperCase();
    // A rider swapped out of the order: their app drops it.
    if (previousRider && String(previousRider) !== String(rider._id)) {
      alertRider(previousRider, {
        title: "Order reassigned",
        body: `Order #${shortId} was given to another rider.`,
        reference_id: updated._id,
        reference_type: "order",
      });
    }
    alertRider(rider._id, {
      title: "New delivery assigned 🛵",
      body: `Order #${shortId} · pick it up from the shop.`,
      reference_id: updated._id,
      reference_type: "order",
    });
    emitToBusinessStaff(businessIds, "order_updated", {
      order_id: String(updated._id),
      status: updated.status,
    });
    notifyUser(updated.user_id.toString(), {
      type: "delivery",
      title: "Rider assigned 🛵",
      body: `${rider.name} will pick up your order #${shortId}.`,
      reference_id: updated._id,
      reference_type: "order",
    });
    return { order: updated, rider };
  }

  /**
   * The shop delivers the order itself, without a rider. Takes it out of the
   * platform pool and marks it on the way; the shop then marks it delivered.
   */
  async selfDeliver(orderId) {
    // One atomic write, so a rider accepting at the same moment can't be overwritten.
    const before = await Order.findOneAndUpdate(
      { _id: orderId, status: "preparing", rider_id: null },
      { $set: { delivery_mode: "restaurant", rider_stage: null } },
    );
    if (!before) {
      const current = await Order.findById(orderId).select("status rider_id");
      throw Object.assign(
        new Error(
          current?.rider_id
            ? "A rider already has this order"
            : "You can deliver an order yourself only while it is preparing",
        ),
        { statusCode: 409 },
      );
    }
    if (before.rider_cancel?.status === "pending") {
      await Order.updateOne(
        { _id: orderId },
        { $set: { "rider_cancel.status": "resolved", "rider_cancel.resolution": "reassigned" } },
      );
    }
    const order = await this.updateOrderStatus(orderId, "out_for_delivery");
    if (before.delivery_mode !== "restaurant") refreshPlatformPool();
    return order;
  }

  /**
   * Business hands an order to the platform rider pool (e.g. the address is
   * outside its own riders' area). Only before any rider has picked it up.
   */
  async sendToPlatform(orderId, businessId, { asAdmin = false } = {}) {
    const order = await Order.findById(orderId);
    if (!order)
      throw Object.assign(new Error("Order not found"), { statusCode: 404 });

    // The business may only act on its own orders; the admin on any.
    if (!asAdmin) {
      const items = await OrderItem.find({ order_id: order._id }).populate({
        path: "product_id",
        select: "business_id",
      });
      const businessIds = items
        .map((i) => i.product_id?.business_id?.toString())
        .filter(Boolean);
      if (!businessIds.includes(String(businessId))) {
        throw Object.assign(new Error("Not authorized for this order"), {
          statusCode: 403,
        });
      }
    }

    if (!["pending", "confirmed", "preparing"].includes(order.status)) {
      throw Object.assign(
        new Error("This order is already with a rider or finished"),
        { statusCode: 400 },
      );
    }

    const previousRider = order.rider_id;
    order.delivery_mode = "platform";
    order.rider_id = null;
    order.rider_stage = null;
    if (order.rider_cancel?.status === "pending") {
      order.rider_cancel.status = "resolved";
      order.rider_cancel.resolution = "platform";
    }
    await order.save();

    if (previousRider) refreshRider(previousRider);
    const biz = await Business.findById(businessId).select("name").lean().catch(() => null);
    alertPlatformRiders(newOrderAlert(order, biz?.name));
    return order;
  }

  async reorder(userId, orderId) {
    const items = await OrderItem.find({ order_id: orderId });
    const extrasKey = (ex) => (ex || []).map((e) => e.id).sort().join(",");
    for (const item of items) {
      // Same size + extras as ordered; prices are re-checked at checkout.
      const variant = item.variant?.id ? { id: item.variant.id, name: item.variant.name, price: item.variant.price } : undefined;
      const extras = (item.extras || []).map((e) => ({ id: e.id, name: e.name, price: e.price }));
      const rows = await Cart.find({ user_id: userId, product_id: item.product_id });
      const existing = rows.find(
        (r) => (r.variant?.id || "") === (variant?.id || "") && extrasKey(r.extras) === extrasKey(extras),
      );
      if (existing) {
        existing.quantity += item.quantity;
        await existing.save();
      } else {
        await Cart.create({
          user_id: userId,
          product_id: item.product_id,
          quantity: item.quantity,
          variant,
          extras,
        });
      }
    }
  }

  async deleteAllOrders() {
    await OrderItem.deleteMany({});
    await Order.deleteMany({});
  }
}

const orderService = new OrderService();

// Exposed so the rider-facing status endpoint can keep ETAs consistent.
orderService.estimateDeliveryAt = estimateDeliveryAt;

module.exports = orderService;
