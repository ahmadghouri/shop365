/**
 * Server-side item pricing. Prices always come from the product document —
 * never from what the client sent — so a customer is charged for the size and
 * extras they actually picked, at the shop's current prices.
 *
 * Rule (same as the web + mobile product pages):
 *   unit price = (chosen size price, or base price) with the product discount
 *                + extras (extras are not discounted)
 */

/** Product discount applied to any price (base or size). */
function discounted(price, product) {
  const p = Number(price) || 0;
  const d = Number(product?.discount) || 0;
  if (!d) return p;
  return Math.max(0, product.discount_type === 'flat' ? p - d : p - (p * d) / 100);
}

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Clients identify a size/extra by its _id, or — for rows without one — by
 * `${name}-${index}`; older list rows only carry the name.
 */
function findOption(list, sel) {
  if (!sel || !Array.isArray(list)) return null;
  const id = sel.id != null ? String(sel.id) : '';
  const name = String(sel.name || '').trim().toLowerCase();
  return (
    list.find((o, i) => id && (String(o._id) === id || `${o.name}-${i}` === id)) ||
    list.find((o) => name && String(o.name || '').trim().toLowerCase() === name) ||
    null
  );
}

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });

/**
 * Validate the chosen size/extras against the product and return them with
 * the product's real prices. Throws 400 if a choice doesn't exist (anymore).
 */
function resolveOptions(product, variant, extras) {
  const title = product?.title || 'This item';
  let size = null;
  if (variant && (variant.id || variant.name)) {
    const s = findOption(product.sizes, variant);
    if (!s) throw badRequest(`The selected size of "${title}" is no longer available. Please remove it and add it again.`);
    size = { id: String(s._id), name: s.name, price: round2(discounted(s.price, product)) };
  }

  const chosen = [];
  const seen = new Set();
  for (const e of Array.isArray(extras) ? extras : []) {
    const x = findOption(product.extras, e);
    if (!x) throw badRequest(`An extra for "${title}" is no longer available. Please remove it and add it again.`);
    const id = String(x._id);
    if (seen.has(id)) continue;
    seen.add(id);
    chosen.push({ id, name: x.name, price: round2(Number(x.price) || 0) });
  }
  return { variant: size, extras: chosen };
}

/** Price of one unit: size (or base) price after discount + extras. */
function unitPrice(product, options) {
  const base = options.variant ? options.variant.price : discounted(product.price, product);
  return round2(base + options.extras.reduce((s, e) => s + e.price, 0));
}

module.exports = { discounted, resolveOptions, unitPrice };
