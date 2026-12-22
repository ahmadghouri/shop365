const Cart = require('./cart.model');
const Product = require('../products/product.model');
const { resolveOptions, unitPrice } = require('../orders/pricing');
const {
  stockTarget,
  lineSizeId,
  targetKey,
  outOfStockMessage,
} = require('../orders/order-stock');
const { successResponse } = require('../../utils/api-response');

const { MAX_CART_QUANTITY, parseQuantity } = require('./cart.rules');

const quantityError = (res) =>
  res.status(422).json({ message: `Quantity must be a whole number from 1 to ${MAX_CART_QUANTITY}` });

function extrasKey(extras) {
  return (extras || []).map((e) => e.id).sort().join(',');
}

/**
 * For a POS-tracked item: the message when the user's cart would hold more of it than is
 * left (`quantity` more, not counting line `exceptLineId`). Null when it fits or is untracked.
 * Checkout takes the stock for real; this only warns early.
 */
async function stockProblem(userId, product, sizeId, quantity, exceptLineId = null) {
  const target = stockTarget(product, sizeId);
  if (!target.tracked) return null;
  const lines = await Cart.find({ user_id: userId, product_id: product._id })
    .select('variant quantity')
    .lean();
  const inCart = lines
    .filter((l) => String(l._id) !== String(exceptLineId) && lineSizeId(l.variant) === target.sizeId)
    .reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  return inCart + quantity > target.stock ? outOfStockMessage(target.label, target.stock) : null;
}

async function addToCart(req, res, next) {
  try {
    const { product_id } = req.body;
    // A negative or fractional quantity would add stock back once stock is tracked.
    const quantity = parseQuantity(req.body.quantity ?? 1);
    if (quantity === null) return quantityError(res);

    // Size/extras are checked against the product and stored with the shop's
    // real prices — the prices the client sends are ignored.
    const product = await Product.findOne({ _id: product_id, deleted_at: null }).catch(() => null);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const { variant, extras } = resolveOptions(product, req.body.variant, req.body.extras);
    const problem = await stockProblem(req.user._id, product, variant?.id, quantity);
    if (problem) return res.status(409).json({ message: problem });

    // Find existing cart item with same product + variant + extras combination
    const userCart = await Cart.find({ user_id: req.user._id, product_id });
    const existing = userCart.find((item) => {
      const sameVariant = (item.variant?.id || '') === (variant?.id || '');
      const sameExtras = extrasKey(item.extras) === extrasKey(extras);
      return sameVariant && sameExtras;
    });

    if (existing) {
      if (existing.quantity + quantity > MAX_CART_QUANTITY) return quantityError(res);
      existing.quantity += quantity;
      await existing.save();
      return successResponse(res, { cart: existing }, 'Item added to cart successfully');
    }

    const cart = await Cart.create({
      user_id: req.user._id,
      product_id,
      quantity,
      variant: variant || undefined,
      extras: extras || [],
    });
    successResponse(res, { cart }, 'Item added to cart successfully');
  } catch (error) { next(error); }
}

async function viewCart(req, res, next) {
  try {
    const cartItems = await Cart.find({ user_id: req.user._id })
      .populate({ path: 'product_id', populate: { path: 'business_id' } })
      .sort({ createdAt: -1 });
    // Same pricing as checkout (product's current size/extra prices).
    const total = cartItems.reduce((sum, item) => {
      const p = item.product_id;
      if (!p) return sum;
      try {
        return sum + unitPrice(p, resolveOptions(p, item.variant, item.extras)) * item.quantity;
      } catch {
        return sum; // size/extra no longer exists — checkout will ask to re-add it
      }
    }, 0);

    // Mark lines of POS-tracked items the shop can no longer cover (checkout would refuse).
    const wanted = new Map();
    const keyOf = (item) => targetKey(String(item.product_id._id), lineSizeId(item.variant));
    for (const item of cartItems) {
      if (!item.product_id) continue;
      wanted.set(keyOf(item), (wanted.get(keyOf(item)) || 0) + (Number(item.quantity) || 0));
    }
    const marked = cartItems.map((item) => {
      const target = item.product_id ? stockTarget(item.product_id, lineSizeId(item.variant)) : null;
      const outOfStock = Boolean(target?.tracked && wanted.get(keyOf(item)) > target.stock);
      return { ...item.toJSON(), out_of_stock: outOfStock };
    });
    successResponse(res, { cartItems: marked, total }, 'Cart retrieved successfully');
  } catch (error) { next(error); }
}

async function removeCart(req, res, next) {
  try {
    await Cart.findOneAndDelete({ _id: req.params.id, user_id: req.user._id });
    successResponse(res, null, 'Item removed from cart');
  } catch (error) { next(error); }
}

async function removeProduct(req, res, next) {
  try {
    await Cart.deleteMany({ user_id: req.user._id, product_id: req.params.id });
    successResponse(res, null, 'Product removed from cart');
  } catch (error) { next(error); }
}

async function updateQuantity(req, res, next) {
  try {
    const quantity = parseQuantity(req.body.quantity);
    if (quantity === null) return quantityError(res);
    // Only a larger quantity is checked, so a customer can always lower it.
    const line = await Cart.findOne({ _id: req.params.id, user_id: req.user._id }).populate('product_id');
    if (line?.product_id && quantity > line.quantity) {
      const problem = await stockProblem(
        req.user._id,
        line.product_id,
        lineSizeId(line.variant),
        quantity,
        line._id
      );
      if (problem) return res.status(409).json({ message: problem });
    }
    const cart = await Cart.findOneAndUpdate(
      { _id: req.params.id, user_id: req.user._id },
      { quantity },
      { returnDocument: 'after' }
    );
    successResponse(res, { cart }, 'Quantity updated successfully');
  } catch (error) { next(error); }
}

async function clearCart(req, res, next) {
  try {
    await Cart.deleteMany({ user_id: req.user._id });
    successResponse(res, null, 'Cart cleared');
  } catch (error) { next(error); }
}

async function getItemCount(req, res, next) {
  try {
    const items = await Cart.find({ user_id: req.user._id });
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    res.json({ item_count: count });
  } catch (error) { next(error); }
}

module.exports = {
  addToCart,
  viewCart,
  removeCart,
  removeProduct,
  updateQuantity,
  clearCart,
  getItemCount,
};
