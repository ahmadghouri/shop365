const { z } = require('zod');

/**
 * Request schemas of the partner API, exactly the rules of contract 5.4 (POS repo
 * docs/SHOP365-AGENT-GUIDE.md). Strict objects: an unknown field is a 400 VALIDATION_ERROR.
 */

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const nullableId = objectId.nullable();

const POS_REF_MAX = 200;
const CODE_MAX = 64;

/** Adds an issue for every repeated (product_id, size_id) pair in `list`. */
const noDuplicatePairs = (listName) => (body, ctx) => {
  if (!Array.isArray(body?.[listName])) return;
  const seen = new Set();
  body[listName].forEach((item, index) => {
    const key = `${String(item?.product_id).toLowerCase()}:${String(item?.size_id ?? '').toLowerCase()}`;
    if (seen.has(key)) {
      ctx.addIssue({
        code: 'custom',
        path: [listName, index],
        message: 'The same product_id and size_id appears more than once',
      });
    }
    seen.add(key);
  });
};

const productsQuery = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(200),
});

const link = z
  .strictObject({
    product_id: objectId,
    size_id: nullableId,
    pos_ref: z.string().min(1).max(POS_REF_MAX).nullable(),
    sku: z.string().max(CODE_MAX).nullable().optional(),
    barcode: z.string().max(CODE_MAX).nullable().optional(),
    track_stock: z.boolean(),
  })
  .refine((item) => !item.track_stock || item.pos_ref !== null, {
    path: ['pos_ref'],
    message: 'track_stock true needs a pos_ref',
  });

const linksBody = z
  .strictObject({ links: z.array(link).min(1).max(500) })
  .superRefine(noDuplicatePairs('links'));

const stockItem = z.strictObject({
  product_id: objectId,
  size_id: nullableId,
  stock_quantity: z.number().int().min(0).max(1000000),
});

const stockBody = z
  .strictObject({
    sync_id: z.string().min(1).max(100),
    // A missing key is the same as null (no order pull yet).
    orders_seen_until: z.iso.datetime({ offset: true }).nullable().optional(),
    items: z.array(stockItem).max(1000),
  })
  .superRefine(noDuplicatePairs('items'));

const NAME_MAX = 200;
const TYPE_MAX = 100;
const SIZE_NAME_MAX = 60;
const MAX_PRICE_PAISA = 1_000_000_000;

/** Adds an issue for every repeated value of `key` in `list`. */
const uniqueBy = (list, key, message) => (body, ctx) => {
  const seen = new Set();
  (body?.[list] ?? []).forEach((item, index) => {
    const value = String(item?.[key]);
    if (seen.has(value)) ctx.addIssue({ code: 'custom', path: [list, index, key], message });
    seen.add(value);
  });
};

const catalogSize = z.strictObject({
  pos_ref: z.string().min(1).max(POS_REF_MAX),
  name: z.string().trim().min(1).max(SIZE_NAME_MAX),
  price_paisa: z.number().int().min(0).max(MAX_PRICE_PAISA),
  sku: z.string().max(CODE_MAX).nullable().optional(),
  barcode: z.string().max(CODE_MAX).nullable().optional(),
});

const catalogItem = z
  .strictObject({
    pos_product_ref: z.string().min(1).max(POS_REF_MAX),
    // A product the shop made by hand and the POS already links to; null makes a new one.
    product_id: nullableId.optional(),
    title: z.string().trim().min(1).max(NAME_MAX),
    type: z.string().trim().min(1).max(TYPE_MAX),
    is_active: z.boolean(),
    sizes: z.array(catalogSize).min(1).max(20),
  })
  .superRefine(uniqueBy('sizes', 'pos_ref', 'The same pos_ref appears more than once'));

const catalogBody = z
  .strictObject({ items: z.array(catalogItem).min(1).max(100) })
  .superRefine(
    uniqueBy('items', 'pos_product_ref', 'The same pos_product_ref appears more than once')
  );

const ordersQuery = z
  .strictObject({
    updated_since: z.iso.datetime({ offset: true }).optional(),
    after_id: objectId.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(100),
  })
  .refine((query) => !query.after_id || query.updated_since, {
    path: ['after_id'],
    message: 'after_id needs updated_since',
  });

const REASON_MAX = 200;

const orderStatusBody = z
  .strictObject({
    status: z.enum(['confirmed', 'preparing', 'cancelled']),
    // Required for cancelled; optional and ignored for the others.
    reason: z.string().nullable().optional(),
  })
  .superRefine((body, ctx) => {
    if (body.status !== 'cancelled') return;
    const length = (body.reason ?? '').trim().length;
    if (length < 1 || length > REASON_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: ['reason'],
        message: `reason is required to cancel, 1-${REASON_MAX} characters`,
      });
    }
  });

const assignRiderBody = z.strictObject({ rider_id: objectId });

module.exports = {
  assignRiderBody,
  productsQuery,
  linksBody,
  stockBody,
  catalogBody,
  ordersQuery,
  orderStatusBody,
  POS_REF_MAX,
};
