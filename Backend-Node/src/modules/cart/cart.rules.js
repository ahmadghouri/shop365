const MAX_CART_QUANTITY = 999;

/** A whole number from 1 to 999 (numeric strings allowed), else null. */
function parseQuantity(value) {
  const quantity = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_CART_QUANTITY
    ? quantity
    : null;
}

module.exports = { MAX_CART_QUANTITY, parseQuantity };
