const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');
const Product = require('../src/modules/products/product.model');
const Order = require('../src/modules/orders/order.model');
const OrderItem = require('../src/modules/orders/order-item.model');
const Cart = require('../src/modules/cart/cart.model');
const PosSyncLog = require('../src/modules/pos-integration/pos-sync-log.model');
const orderService = require('../src/modules/orders/order.service');

useTestDatabase();

const DAY = 24 * 60 * 60 * 1000;

const authed = (method, path, token) =>
  request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`);

const pos = (method, path, key) => request(app)[method](`/api/pos/v1${path}`).set('X-Pos-Key', key);

/** An admin, a business with POS switched on and connected, its provider, and the key. */
async function connectedShop(name = 'Madina Super Store') {
  const admin = await createUser({ role: UserRole.ADMIN, name: 'Super Admin' });
  const business = await createBusiness({ name });
  const provider = await createUser({ role: UserRole.RESTAURANT_ADMIN, business_id: business._id });
  await authed('put', `/admin/providers/${business._id}/pos`, admin.token)
    .send({ allowed: true })
    .expect(200);
  const response = await authed('post', '/restaurantAdmin/pos-connection/connect', provider.token)
    .send()
    .expect(200);
  return { admin, business, provider, key: response.body.data.key };
}

const makeProduct = (business, fields = {}) =>
  Product.create({
    title: 'Daal Mash',
    description: '1 kg pack',
    type: 'grocery',
    price: 480,
    business_id: business._id,
    ...fields,
  });

const withSizes = (business, fields = {}) =>
  makeProduct(business, {
    title: 'Basmati Rice',
    sizes: [
      { name: '1 kg', price: 300 },
      { name: '5 kg', price: 1400 },
    ],
    ...fields,
  });

const link = (productId, fields = {}) => ({
  product_id: String(productId),
  size_id: null,
  pos_ref: `pos:${productId}`,
  track_stock: true,
  ...fields,
});

const putLinks = (key, links) => pos('put', '/products/links', key).send({ links });

let syncCounter = 0;
const putStock = (key, items, fields = {}) => {
  syncCounter += 1;
  return pos('put', '/stock', key).send({
    sync_id: `sync-${syncCounter}`,
    orders_seen_until: null,
    items,
    ...fields,
  });
};

/** A tracked product with `stock` items (linked, then stock pushed). */
async function trackedProduct(shop, stock, fields = {}) {
  const product = await makeProduct(shop.business, fields);
  await putLinks(shop.key, [link(product._id)]).expect(200);
  await putStock(shop.key, [
    { product_id: String(product._id), size_id: null, stock_quantity: stock },
  ]).expect(200);
  return product;
}

/** An order of this business, made directly (not through checkout). */
async function directOrder(business, user, lines, fields = {}) {
  const order = await Order.create({
    user_id: user._id,
    business_id: business._id,
    total_price: 100,
    ...fields,
  });
  await OrderItem.insertMany(
    lines.map(({ product, sizeId, quantity }) => ({
      order_id: order._id,
      product_id: product._id,
      price: 1,
      quantity,
      ...(sizeId ? { variant: { id: String(sizeId), name: 'size', price: 1 } } : {}),
    }))
  );
  return order;
}

const stockOf = async (productId, sizeId) => {
  const product = await Product.findById(productId).lean();
  if (!sizeId) return product.stock_quantity;
  return product.sizes.find((s) => String(s._id) === String(sizeId)).stock_quantity;
};

const addToCart = (token, body) => authed('post', '/cart', token).send(body);
const placeOrder = (token) => authed('post', '/order', token).send({});

describe('GET /api/pos/v1/products', () => {
  it('lists the business products in the contract shape, prices in paisa', async () => {
    const { business, key } = await connectedShop();
    const daal = await makeProduct(business, { price: 12.345 });
    const rice = await withSizes(business);

    const response = await pos('get', '/products', key).expect(200);

    expect(response.body).toEqual({
      products: [
        {
          id: String(daal._id),
          title: 'Daal Mash',
          type: 'grocery',
          is_active: true,
          price_paisa: 1235,
          sku: null,
          barcode: null,
          pos_ref: null,
          track_stock: false,
          stock_quantity: null,
          sizes: [],
        },
        expect.objectContaining({
          id: String(rice._id),
          price_paisa: 48000,
          sizes: [
            {
              id: String(rice.sizes[0]._id),
              name: '1 kg',
              price_paisa: 30000,
              sku: null,
              barcode: null,
              pos_ref: null,
              track_stock: false,
              stock_quantity: null,
            },
            expect.objectContaining({ id: String(rice.sizes[1]._id), price_paisa: 140000 }),
          ],
        }),
      ],
      pagination: { page: 1, limit: 200, total: 2 },
    });
  });

  it('never lists deleted, easy buy or other businesses products, and pages by id', async () => {
    const { business, key } = await connectedShop();
    const other = await createBusiness({ name: 'Other Shop' });
    const first = await makeProduct(business, { title: 'First' });
    const second = await makeProduct(business, { title: 'Second' });
    await makeProduct(business, { title: 'Deleted', deleted_at: new Date() });
    await makeProduct(business, { title: 'Easy', type: 'easy_buy' });
    await makeProduct(other, { title: 'Not mine' });

    const page1 = await pos('get', '/products?page=1&limit=1', key).expect(200);
    const page2 = await pos('get', '/products?page=2&limit=1', key).expect(200);

    expect(page1.body.products.map((p) => p.id)).toEqual([String(first._id)]);
    expect(page2.body.products.map((p) => p.id)).toEqual([String(second._id)]);
    expect(page2.body.pagination).toEqual({ page: 2, limit: 1, total: 2 });
  });

  it.each(['page=0', 'page=abc', 'limit=201', 'limit=1.5', 'other=1'])(
    'refuses %s',
    async (query) => {
      const { key } = await connectedShop();

      const response = await pos('get', `/products?${query}`, key).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details.issues.length).toBeGreaterThan(0);
    }
  );
});

describe('PUT /api/pos/v1/products/links', () => {
  it('links a product and a size; a new tracked item starts out of stock', async () => {
    const { business, key } = await connectedShop();
    const daal = await makeProduct(business);
    const rice = await withSizes(business);

    const response = await putLinks(key, [
      link(daal._id, { pos_ref: 'p1:unit', sku: 'DAAL-1KG', barcode: '2000000000039' }),
      link(rice._id, { size_id: String(rice.sizes[1]._id), pos_ref: 'p2:5kg' }),
    ]).expect(200);

    expect(response.body).toEqual({ updated: 2 });
    const listed = (await pos('get', '/products', key).expect(200)).body.products;
    expect(listed[0]).toMatchObject({
      pos_ref: 'p1:unit',
      sku: 'DAAL-1KG',
      barcode: '2000000000039',
      track_stock: true,
      stock_quantity: 0,
    });
    expect(listed[1]).toMatchObject({ pos_ref: null, track_stock: false });
    expect(listed[1].sizes[0]).toMatchObject({ pos_ref: null, track_stock: false });
    expect(listed[1].sizes[1]).toMatchObject({
      pos_ref: 'p2:5kg',
      track_stock: true,
      stock_quantity: 0,
    });
  });

  it('keeps sku when omitted, clears it with null, keeps stock of a tracked item, unlinks', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 7);
    await putLinks(shop.key, [link(daal._id, { sku: 'A', barcode: 'B' })]).expect(200);

    await putLinks(shop.key, [link(daal._id, { pos_ref: 'new-ref' })]).expect(200);
    let saved = await Product.findById(daal._id).lean();
    expect(saved).toMatchObject({ sku: 'A', barcode: 'B', pos_ref: 'new-ref', stock_quantity: 7 });

    await putLinks(shop.key, [link(daal._id, { sku: null })]).expect(200);
    saved = await Product.findById(daal._id).lean();
    expect(saved).toMatchObject({ sku: null, barcode: 'B' });

    await putLinks(shop.key, [link(daal._id, { pos_ref: null, track_stock: false })]).expect(200);
    saved = await Product.findById(daal._id).lean();
    expect(saved).toMatchObject({ pos_ref: null, track_stock: false, stock_quantity: null });
  });

  it.each([
    ['size_id null on a product with sizes', (rice) => [link(rice._id)]],
    [
      'the same pair twice',
      (rice) => [
        link(rice._id, { size_id: String(rice.sizes[0]._id) }),
        link(rice._id, { size_id: String(rice.sizes[0]._id) }),
      ],
    ],
    [
      '501 links',
      (rice) =>
        Array.from({ length: 501 }, () => link(rice._id, { size_id: String(rice.sizes[0]._id) })),
    ],
    ['track_stock without pos_ref', (rice) => [link(rice._id, { pos_ref: null })]],
    ['an unknown field', (rice) => [link(rice._id, { price: 5 })]],
    ['no links', () => []],
  ])('refuses %s with 400 and changes nothing', async (_, makeLinks) => {
    const { business, key } = await connectedShop();
    const rice = await withSizes(business);

    const response = await putLinks(key, makeLinks(rice)).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const saved = await Product.findById(rice._id).lean();
    expect(saved.sizes.every((s) => !s.track_stock)).toBe(true);
  });

  it("answers 404 for another business's product and changes nothing", async () => {
    const { business, key } = await connectedShop();
    const mine = await makeProduct(business);
    const theirs = await makeProduct(await createBusiness({ name: 'Other' }));

    const response = await putLinks(key, [link(mine._id), link(theirs._id)]).expect(404);

    expect(response.body).toEqual({
      error: {
        code: 'PRODUCT_NOT_FOUND',
        message: 'Product or size not found',
        details: { index: 1, product_id: String(theirs._id), size_id: null },
      },
    });
    expect((await Product.findById(mine._id).lean()).track_stock).toBe(false);
  });

  it('answers 404 for a size that does not exist', async () => {
    const { business, key } = await connectedShop();
    const rice = await withSizes(business);

    const response = await putLinks(key, [
      link(rice._id, { size_id: String(business._id) }),
    ]).expect(404);

    expect(response.body.error.details.index).toBe(0);
  });

  it('keeps pos_ref out of customer JSON but shows stock', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 3);

    const response = await request(app).get(`/api/products/${daal._id}`).expect(200);

    expect(response.body.data).not.toHaveProperty('pos_ref');
    expect(response.body.data).toMatchObject({
      track_stock: true,
      stock_quantity: 3,
      in_stock: true,
    });
  });
});

describe('PUT /api/pos/v1/stock', () => {
  it('sets (not adds) stock of tracked items and skips everything else', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 5);
    const rice = await withSizes(shop.business);
    await putLinks(shop.key, [link(rice._id, { size_id: String(rice.sizes[0]._id) })]).expect(200);
    const untracked = await makeProduct(shop.business, { title: 'Untracked' });
    const theirs = await makeProduct(await createBusiness({ name: 'Other' }), {
      track_stock: true,
      stock_quantity: 4,
    });
    const unknown = String(theirs._id).replace(/^.{4}/, 'ffff');

    const items = [
      { product_id: String(daal._id), size_id: null, stock_quantity: 12 },
      { product_id: String(rice._id), size_id: String(rice.sizes[0]._id), stock_quantity: 9 },
      { product_id: String(rice._id), size_id: String(rice.sizes[1]._id), stock_quantity: 9 },
      { product_id: String(untracked._id), size_id: null, stock_quantity: 3 },
      { product_id: String(theirs._id), size_id: null, stock_quantity: 3 },
      { product_id: unknown, size_id: null, stock_quantity: 3 },
    ];
    const response = await putStock(shop.key, items).expect(200);

    expect(response.body).toEqual({
      applied: 2,
      skipped: items.slice(2).map(({ product_id, size_id }) => ({
        product_id,
        size_id,
        code: 'ITEM_NOT_TRACKED',
      })),
    });
    expect(await stockOf(daal._id)).toBe(12);
    expect(await stockOf(rice._id, rice.sizes[0]._id)).toBe(9);
    expect(await stockOf(rice._id, rice.sizes[1]._id)).toBe(null);
    expect(await stockOf(untracked._id)).toBe(null);
    expect(await stockOf(theirs._id)).toBe(4);
  });

  it('answers the same sync_id twice with the first answer, applied once', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 5);
    const body = (quantity) => ({
      sync_id: 'same-sync',
      orders_seen_until: null,
      items: [{ product_id: String(daal._id), size_id: null, stock_quantity: quantity }],
    });

    const first = await pos('put', '/stock', shop.key).send(body(20)).expect(200);
    const second = await pos('put', '/stock', shop.key).send(body(30)).expect(200);

    expect(second.body).toEqual(first.body);
    expect(await stockOf(daal._id)).toBe(20);
    expect(await PosSyncLog.countDocuments({ sync_id: 'same-sync' })).toBe(1);
  });

  it('subtracts orders created since orders_seen_until, not cancelled ones, never below 0', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const daal = await trackedProduct(shop, 1);
    const rice = await withSizes(shop.business);
    const size = rice.sizes[0]._id;
    await putLinks(shop.key, [link(rice._id, { size_id: String(size) })]).expect(200);
    const seen = new Date(Date.now() - 60 * 1000);
    const before = await directOrder(shop.business, user, [{ product: daal, quantity: 4 }]);
    await Order.collection.updateOne(
      { _id: before._id },
      { $set: { createdAt: new Date(seen - 1000) } }
    );
    await directOrder(shop.business, user, [
      { product: daal, quantity: 2 },
      { product: rice, sizeId: size, quantity: 3 },
    ]);
    await directOrder(shop.business, user, [{ product: daal, quantity: 5 }], {
      status: 'cancelled',
    });

    await putStock(
      shop.key,
      [
        { product_id: String(daal._id), size_id: null, stock_quantity: 10 },
        { product_id: String(rice._id), size_id: String(size), stock_quantity: 2 },
      ],
      { orders_seen_until: seen.toISOString() }
    ).expect(200);

    expect(await stockOf(daal._id)).toBe(8);
    expect(await stockOf(rice._id, size)).toBe(0);
  });

  it('takes an order placed during the push once more (race guard)', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const daal = await trackedProduct(shop, 1);
    const rice = await withSizes(shop.business);
    const size = rice.sizes[1]._id;
    await putLinks(shop.key, [link(rice._id, { size_id: String(size) })]).expect(200);
    // An order lands after the counts were made, just before the values are written.
    const realBulkWrite = Product.bulkWrite.bind(Product);
    const spy = jest.spyOn(Product, 'bulkWrite').mockImplementationOnce(async (...args) => {
      await directOrder(shop.business, user, [
        { product: daal, quantity: 3 },
        { product: rice, sizeId: size, quantity: 2 },
      ]);
      return realBulkWrite(...args);
    });

    try {
      await putStock(shop.key, [
        { product_id: String(daal._id), size_id: null, stock_quantity: 10 },
        { product_id: String(rice._id), size_id: String(size), stock_quantity: 1 },
      ]).expect(200);
    } finally {
      spy.mockRestore();
    }

    expect(await stockOf(daal._id)).toBe(7);
    expect(await stockOf(rice._id, size)).toBe(0);
    expect(await stockOf(rice._id, rice.sizes[0]._id)).toBe(null);
  });

  it('uses the last 7 days when orders_seen_until is null', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const daal = await trackedProduct(shop, 1);
    const old = await directOrder(shop.business, user, [{ product: daal, quantity: 4 }]);
    await Order.collection.updateOne(
      { _id: old._id },
      { $set: { createdAt: new Date(Date.now() - 8 * DAY) } }
    );
    await directOrder(shop.business, user, [{ product: daal, quantity: 1 }]);

    await putStock(shop.key, [
      { product_id: String(daal._id), size_id: null, stock_quantity: 10 },
    ]).expect(200);

    expect(await stockOf(daal._id)).toBe(9);
  });

  it.each([
    ['a negative quantity', { stock_quantity: -1 }],
    ['a fraction', { stock_quantity: 1.5 }],
    ['more than 1,000,000', { stock_quantity: 1000001 }],
  ])('refuses %s', async (_, fields) => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 1);

    const response = await putStock(shop.key, [
      { product_id: String(daal._id), size_id: null, stock_quantity: 1, ...fields },
    ]).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses a missing sync_id, a bad orders_seen_until and a duplicate pair', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 1);
    const item = { product_id: String(daal._id), size_id: null, stock_quantity: 1 };

    await pos('put', '/stock', shop.key)
      .send({ items: [item] })
      .expect(400);
    await putStock(shop.key, [item], { orders_seen_until: 'yesterday' }).expect(400);
    await putStock(shop.key, [item, item]).expect(400);
    await putStock(shop.key, [], { orders_seen_until: undefined }).expect(200);
  });
});

describe('provider disconnect', () => {
  it('stops stock tracking of the business products, keeping their links', async () => {
    const shop = await connectedShop();
    const product = await trackedProduct(shop, 5);
    const sized = await withSizes(shop.business);
    const [size] = sized.sizes;
    await putLinks(shop.key, [link(sized._id, { size_id: String(size._id) })]).expect(200);

    await authed('post', '/restaurantAdmin/pos-connection/disconnect', shop.provider.token)
      .send()
      .expect(200);

    const plain = await Product.findById(product._id).lean();
    const withSize = await Product.findById(sized._id).lean();
    expect(plain).toMatchObject({ track_stock: false, stock_quantity: null });
    expect(plain.pos_ref).toBe(`pos:${product._id}`);
    expect(withSize.sizes[0]).toMatchObject({ track_stock: false, stock_quantity: null });
  });
});

describe('product edits by the provider', () => {
  it('keep size ids, their links and stock, and ignore POS fields', async () => {
    const shop = await connectedShop();
    const rice = await withSizes(shop.business);
    const [small, large] = rice.sizes.map((s) => String(s._id));
    await putLinks(shop.key, [
      link(rice._id, { size_id: small, pos_ref: 'p:1kg', sku: 'R1' }),
    ]).expect(200);
    await putStock(shop.key, [
      { product_id: String(rice._id), size_id: small, stock_quantity: 6 },
    ]).expect(200);

    // The edit screen sends sizes without _id, renamed by case/space, one removed, one new.
    await authed('put', `/products/${rice._id}`, shop.provider.token)
      .send({
        title: 'Basmati Rice',
        track_stock: false,
        stock_quantity: 999,
        pos_ref: 'hack',
        sizes: [
          { name: ' 1 KG ', price: 320, track_stock: false, stock_quantity: 999 },
          { name: '10 kg', price: 2600 },
        ],
      })
      .expect(200);

    const saved = await Product.findById(rice._id).lean();
    expect(saved.sizes).toHaveLength(2);
    expect(saved.sizes[0]).toMatchObject({
      name: '1 KG',
      price: 320,
      pos_ref: 'p:1kg',
      sku: 'R1',
      track_stock: true,
      stock_quantity: 6,
    });
    expect(String(saved.sizes[0]._id)).toBe(small);
    expect(String(saved.sizes[1]._id)).not.toBe(large);
    expect(saved.sizes[1]).toMatchObject({ name: '10 kg', track_stock: false, pos_ref: null });
    expect(saved).toMatchObject({ track_stock: false, stock_quantity: null, pos_ref: null });

    const listed = (await pos('get', '/products', shop.key).expect(200)).body.products[0];
    expect(listed.sizes[0]).toMatchObject({ id: small, pos_ref: 'p:1kg', stock_quantity: 6 });
  });

  it('keeps a size matched by _id even when renamed', async () => {
    const shop = await connectedShop();
    const rice = await withSizes(shop.business);
    const small = String(rice.sizes[0]._id);

    await authed('put', `/products/${rice._id}`, shop.provider.token)
      .send({ sizes: [{ _id: small, name: 'One kilo', price: 300 }] })
      .expect(200);

    const saved = await Product.findById(rice._id).lean();
    expect(saved.sizes.map((s) => [String(s._id), s.name])).toEqual([[small, 'One kilo']]);
  });

  it('cannot set POS fields when adding a product', async () => {
    const shop = await connectedShop();

    await authed('post', '/restaurantAdmin/add-products', shop.provider.token)
      .send({
        title: 'Sugar',
        description: '1 kg',
        type: 'grocery',
        price: 150,
        track_stock: true,
        stock_quantity: 50,
        pos_ref: 'x',
        sku: 'S',
      })
      .expect(200);

    const saved = await Product.findOne({ title: 'Sugar' }).lean();
    expect(saved).toMatchObject({
      track_stock: false,
      stock_quantity: null,
      pos_ref: null,
      sku: null,
    });
  });
});

describe('stock in the order flow', () => {
  async function customer() {
    return createUser();
  }

  it('takes tracked stock at checkout and leaves untracked items alone', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 5);
    const rice = await withSizes(shop.business);
    const size = String(rice.sizes[0]._id);
    await putLinks(shop.key, [link(rice._id, { size_id: size })]).expect(200);
    await putStock(shop.key, [
      { product_id: String(rice._id), size_id: size, stock_quantity: 4 },
    ]).expect(200);
    const sugar = await makeProduct(shop.business, { title: 'Sugar' });
    const { token } = await customer();
    await addToCart(token, { product_id: daal._id, quantity: 2 }).expect(200);
    await addToCart(token, { product_id: rice._id, quantity: 3, variant: { id: size } }).expect(
      200
    );
    await addToCart(token, { product_id: sugar._id, quantity: 9 }).expect(200);

    const response = await placeOrder(token).expect(200);

    expect(await stockOf(daal._id)).toBe(3);
    expect(await stockOf(rice._id, size)).toBe(1);
    expect(await stockOf(sugar._id)).toBe(null);
    const order = await Order.findById(response.body[0]._id).lean();
    expect(String(order.business_id)).toBe(String(shop.business._id));
    const lines = await OrderItem.find({ order_id: order._id }).lean();
    const flags = Object.fromEntries(lines.map((l) => [String(l.product_id), l.stock_decremented]));
    expect(flags).toEqual({
      [String(daal._id)]: true,
      [String(rice._id)]: true,
      [String(sugar._id)]: false,
    });
  });

  it('refuses with 409 when stock is short: nothing created, cart kept, other shops undone', async () => {
    const shop = await connectedShop();
    const other = await connectedShop('Second Shop');
    const daal = await trackedProduct(shop, 5);
    const rice = await trackedProduct(other, 5, { title: 'Rice' });
    const { token } = await customer();
    await addToCart(token, { product_id: daal._id, quantity: 2 }).expect(200);
    await addToCart(token, { product_id: rice._id, quantity: 2 }).expect(200);
    await Product.updateOne({ _id: rice._id }, { stock_quantity: 1 });

    const response = await placeOrder(token).expect(409);

    expect(response.body.message).toBe('Rice is out of stock. Only 1 left.');
    expect(await Order.countDocuments()).toBe(0);
    expect(await Cart.countDocuments()).toBe(2);
    expect(await stockOf(daal._id)).toBe(5);
    expect(await stockOf(rice._id)).toBe(1);
  });

  it('lets exactly one of two parallel checkouts take the last item', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 1);
    const buyers = [await customer(), await customer()];
    for (const buyer of buyers) await addToCart(buyer.token, { product_id: daal._id }).expect(200);

    const results = await Promise.all(buyers.map((b) => placeOrder(b.token)));

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stockOf(daal._id)).toBe(0);
    expect(await Order.countDocuments()).toBe(1);
  });

  it('puts stock back exactly once on cancel, and not after delivery', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 5);
    const { token } = await customer();
    await addToCart(token, { product_id: daal._id, quantity: 2 }).expect(200);
    const [order] = (await placeOrder(token).expect(200)).body;
    expect(await stockOf(daal._id)).toBe(3);

    await authed('put', `/orders/${order._id}/status`, shop.provider.token)
      .send({ status: 'cancelled' })
      .expect(200);
    await Promise.all([
      orderService.updateOrderStatus(order._id, 'cancelled'),
      orderService.updateOrderStatus(order._id, 'cancelled'),
    ]);
    expect(await stockOf(daal._id)).toBe(5);

    await addToCart(token, { product_id: daal._id, quantity: 1 }).expect(200);
    const [delivered] = (await placeOrder(token).expect(200)).body;
    await orderService.updateOrderStatus(delivered._id, 'delivered');
    await orderService.updateOrderStatus(delivered._id, 'cancelled');
    expect(await stockOf(daal._id)).toBe(4);
  });

  it('puts stock back when the admin cancels', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 5);
    const { token } = await customer();
    await addToCart(token, { product_id: daal._id, quantity: 2 }).expect(200);
    const [order] = (await placeOrder(token).expect(200)).body;

    await authed('put', `/admin/orders/${order._id}/cancel`, shop.admin.token).send().expect(200);

    expect(await stockOf(daal._id)).toBe(5);
  });

  it('does not put back stock of an item unlinked since the order', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 5);
    const { token } = await customer();
    await addToCart(token, { product_id: daal._id, quantity: 2 }).expect(200);
    const [order] = (await placeOrder(token).expect(200)).body;
    await putLinks(shop.key, [link(daal._id, { pos_ref: null, track_stock: false })]).expect(200);

    await orderService.updateOrderStatus(order._id, 'cancelled');

    expect(await Product.findById(daal._id).lean()).toMatchObject({
      track_stock: false,
      stock_quantity: null,
    });
  });
});

describe('cart with tracked stock', () => {
  it('refuses to hold more than is left, and marks lines the shop can no longer cover', async () => {
    const shop = await connectedShop();
    const daal = await trackedProduct(shop, 3);
    const { token } = await createUser();

    await addToCart(token, { product_id: daal._id, quantity: 2 }).expect(200);
    const tooMany = await addToCart(token, { product_id: daal._id, quantity: 2 }).expect(409);
    expect(tooMany.body.message).toBe('Daal Mash is out of stock. Only 3 left.');

    const line = await Cart.findOne().lean();
    await authed('patch', `/cart/update/${line._id}`, token).send({ quantity: 4 }).expect(409);
    await authed('patch', `/cart/update/${line._id}`, token).send({ quantity: 3 }).expect(200);

    let cart = (await authed('get', '/cart', token).expect(200)).body.data.cartItems;
    expect(cart[0].out_of_stock).toBe(false);
    expect(cart[0].product_id).not.toHaveProperty('pos_ref');

    await Product.updateOne({ _id: daal._id }, { stock_quantity: 0 });
    cart = (await authed('get', '/cart', token).expect(200)).body.data.cartItems;
    expect(cart[0].out_of_stock).toBe(true);
    expect(cart[0].product_id.in_stock).toBe(false);
    // Lowering is always allowed.
    await authed('patch', `/cart/update/${line._id}`, token).send({ quantity: 1 }).expect(200);
  });
});
