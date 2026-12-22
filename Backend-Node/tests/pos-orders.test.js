// Customer notifications are spied on; everything else in the socket service stays real.
jest.mock('../src/services/socket.service', () => ({
  ...jest.requireActual('../src/services/socket.service'),
  notifyUser: jest.fn(),
}));

const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');
const Product = require('../src/modules/products/product.model');
const Order = require('../src/modules/orders/order.model');
const OrderItem = require('../src/modules/orders/order-item.model');
const Address = require('../src/modules/addresses/address.model');
const { notifyUser } = require('../src/services/socket.service');

useTestDatabase();

beforeEach(() => notifyUser.mockClear());

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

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

/** An order of this business, made directly (not through checkout). */
async function directOrder(business, user, lines, fields = {}) {
  const order = await Order.create({
    user_id: user._id,
    business_id: business._id,
    total_price: 100,
    status_history: [{ status: 'pending', at: new Date() }],
    ...fields,
  });
  await OrderItem.insertMany(
    lines.map(({ product, sizeId, quantity = 1, price = 1, ...rest }) => ({
      order_id: order._id,
      product_id: product._id,
      price,
      quantity,
      ...(sizeId ? { variant: { id: String(sizeId), name: 'size', price } } : {}),
      ...rest,
    }))
  );
  return order;
}

/** Sets updatedAt directly (no timestamps), so the order is past the settle window. */
const setUpdatedAt = (order, date) =>
  Order.collection.updateOne({ _id: order._id }, { $set: { updatedAt: date } });

const ago = (ms) => new Date(Date.now() - ms);

const listOrders = (key, query = '') => pos('get', `/orders${query}`, key);

const setStatus = (key, orderId, body) => pos('put', `/orders/${orderId}/status`, key).send(body);

const stockOf = async (productId) => (await Product.findById(productId).lean()).stock_quantity;

describe('GET /api/pos/v1/orders', () => {
  it('maps every field of an order', async () => {
    const shop = await connectedShop();
    const { user } = await createUser({ name: 'Bilal', city: 'Lahore' });
    const address = await Address.create({
      user_id: user._id,
      label: 'Home',
      address: 'House 12',
      street: ' ',
      area: 'Model Town',
      city: 'Lahore',
    });
    const rice = await makeProduct(shop.business, {
      title: 'Basmati Rice',
      pos_ref: 'rice',
      sizes: [{ name: '1 kg', price: 300, pos_ref: 'rice:1kg' }],
    });
    const gone = await makeProduct(shop.business, { title: 'Old', deleted_at: new Date() });
    const order = await directOrder(
      shop.business,
      user,
      [
        {
          product: rice,
          sizeId: rice.sizes[0]._id,
          quantity: 2,
          price: 480.5,
          extras: [{ id: 'x1', name: 'Gift wrap', price: 0.5 }],
        },
        { product: gone, quantity: 1, price: 10 },
      ],
      {
        address_id: address._id,
        delivery_mode: 'restaurant',
        delivery_fee: 100,
        voucher_discount: 50.25,
        total_price: 1021,
        payment_method: 'jazzcash',
        cancel_reason: null,
      }
    );
    const updatedAt = ago(10 * SECOND);
    await setUpdatedAt(order, updatedAt);
    const items = await OrderItem.find({ order_id: order._id }).sort({ _id: 1 }).lean();

    const response = await listOrders(shop.key).expect(200);

    const id = String(order._id);
    expect(response.body).toEqual({
      orders: [
        {
          id,
          number: `S365-${id.slice(-6).toUpperCase()}`,
          status: 'pending',
          created_at: order.createdAt.toISOString(),
          updated_at: updatedAt.toISOString(),
          customer: {
            name: 'Bilal',
            phone: user.phone_no,
            address: 'House 12, Model Town, Lahore',
          },
          delivery_mode: 'restaurant',
          rider: null,
          delivery_fee_paisa: 10000,
          voucher_discount_paisa: 5025,
          total_paisa: 102100,
          payment: { method: 'jazzcash' },
          items: [
            {
              id: String(items[0]._id),
              product_id: String(rice._id),
              size_id: String(rice.sizes[0]._id),
              title: 'Basmati Rice',
              size_name: 'size',
              pos_ref: 'rice:1kg',
              quantity: 2,
              unit_price_paisa: 48050,
              extras: [{ name: 'Gift wrap', price_paisa: 50 }],
              line_total_paisa: 96100,
            },
            {
              id: String(items[1]._id),
              product_id: String(gone._id),
              size_id: null,
              title: '',
              size_name: null,
              pos_ref: null,
              quantity: 1,
              unit_price_paisa: 1000,
              extras: [],
              line_total_paisa: 1000,
            },
          ],
          status_history: [{ status: 'pending', at: order.status_history[0].at.toISOString() }],
          cancel_reason: null,
        },
      ],
      next_cursor: { updated_since: updatedAt.toISOString(), after_id: id },
      has_more: false,
    });
  });

  it('fills the gaps of an old order: platform, cash on delivery, user address, voucher', async () => {
    const shop = await connectedShop();
    const { user } = await createUser({ address: 'Flat 3', street: 'Mall Road', city: 'Lahore' });
    const product = await makeProduct(shop.business);
    const removedId = (await makeProduct(shop.business, { title: 'Removed' }))._id;
    const updatedAt = ago(10 * SECOND);
    // As stored before the POS fields existed: no delivery_mode, payment_method,
    // voucher_discount, cancel_reason or address.
    const { insertedId } = await Order.collection.insertOne({
      user_id: user._id,
      business_id: shop.business._id,
      total_price: 1000,
      delivery_fee: 100,
      status: 'pending',
      status_history: [],
      createdAt: updatedAt,
      updatedAt,
    });
    await OrderItem.insertMany([
      { order_id: insertedId, product_id: product._id, price: 480, quantity: 2 },
      { order_id: insertedId, product_id: removedId, price: 50, quantity: 1 },
    ]);
    await Product.deleteOne({ _id: removedId });

    const response = await listOrders(shop.key).expect(200);

    const [order] = response.body.orders;
    expect(order).toMatchObject({
      customer: { address: 'Flat 3, Mall Road, Lahore' },
      delivery_mode: 'platform',
      payment: { method: 'cash_on_delivery' },
      // 960 + 50 + 100 - 1000 rupees
      voucher_discount_paisa: 11000,
      cancel_reason: null,
      status_history: [],
    });
    expect(order.items[1]).toMatchObject({ title: '', pos_ref: null, line_total_paisa: 5000 });
  });

  it('maps meezan to meezan_bank and gives "" for a customer without any address', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const product = await makeProduct(shop.business);
    const order = await directOrder(shop.business, user, [{ product }], {
      payment_method: 'meezan',
    });
    await setUpdatedAt(order, ago(10 * SECOND));

    const response = await listOrders(shop.key).expect(200);

    expect(response.body.orders[0]).toMatchObject({
      payment: { method: 'meezan_bank' },
      customer: { address: '' },
      voucher_discount_paisa: 0,
    });
  });

  it('pages orders with the same updatedAt without skipping or repeating any', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const product = await makeProduct(shop.business);
    const same = ago(60 * SECOND);
    const orders = [];
    for (let i = 0; i < 5; i += 1) {
      const order = await directOrder(shop.business, user, [{ product }]);
      await setUpdatedAt(order, same);
      orders.push(String(order._id));
    }

    const seen = [];
    const hasMore = [];
    let query = '?limit=2';
    for (let call = 0; call < 5; call += 1) {
      const { body } = await listOrders(shop.key, query).expect(200);
      seen.push(...body.orders.map((o) => o.id));
      hasMore.push(body.has_more);
      if (!body.has_more) {
        expect(body.next_cursor).toEqual({
          updated_since: same.toISOString(),
          after_id: [...orders].sort()[4],
        });
        query = `?updated_since=${body.next_cursor.updated_since}&after_id=${body.next_cursor.after_id}`;
        break;
      }
      query = `?limit=2&updated_since=${body.next_cursor.updated_since}&after_id=${body.next_cursor.after_id}`;
    }

    expect(seen).toEqual([...orders].sort());
    expect(hasMore).toEqual([true, true, false]);

    // Continuing from the last cursor: nothing new, and the cursor moves to now - 5 s.
    const before = Date.now();
    const { body } = await listOrders(shop.key, query).expect(200);
    expect(body.orders).toEqual([]);
    expect(body.has_more).toBe(false);
    expect(body.next_cursor.after_id).toBeNull();
    const next = new Date(body.next_cursor.updated_since).getTime();
    expect(next).toBeGreaterThanOrEqual(before - 5 * SECOND - 50);
    expect(next).toBeLessThanOrEqual(Date.now() - 5 * SECOND);
  });

  it('with only updated_since includes orders updated exactly then', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const product = await makeProduct(shop.business);
    const at = ago(60 * SECOND);
    const order = await directOrder(shop.business, user, [{ product }]);
    await setUpdatedAt(order, at);

    const { body } = await listOrders(shop.key, `?updated_since=${at.toISOString()}`).expect(200);

    expect(body.orders.map((o) => o.id)).toEqual([String(order._id)]);
  });

  it('lists only orders updated at least 5 s ago (settle window)', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const product = await makeProduct(shop.business);
    const settled = await directOrder(shop.business, user, [{ product }]);
    await setUpdatedAt(settled, ago(6 * SECOND));
    const fresh = await directOrder(shop.business, user, [{ product }]);
    await setUpdatedAt(fresh, ago(2 * SECOND));

    const { body } = await listOrders(shop.key).expect(200);

    expect(body.orders.map((o) => o.id)).toEqual([String(settled._id)]);
    expect(body.has_more).toBe(false);
  });

  it('first sync covers the last 7 days only', async () => {
    const shop = await connectedShop();
    const { user } = await createUser();
    const product = await makeProduct(shop.business);
    const old = await directOrder(shop.business, user, [{ product }]);
    await setUpdatedAt(old, ago(7 * DAY + 60 * SECOND));
    const recent = await directOrder(shop.business, user, [{ product }]);
    await setUpdatedAt(recent, ago(6 * DAY));

    const { body } = await listOrders(shop.key).expect(200);

    expect(body.orders.map((o) => o.id)).toEqual([String(recent._id)]);
  });

  it("never lists another business's orders", async () => {
    const shop = await connectedShop();
    const other = await connectedShop('Other Shop');
    const { user } = await createUser();
    const mine = await directOrder(shop.business, user, [
      { product: await makeProduct(shop.business) },
    ]);
    const theirs = await directOrder(other.business, user, [
      { product: await makeProduct(other.business) },
    ]);
    await setUpdatedAt(mine, ago(10 * SECOND));
    await setUpdatedAt(theirs, ago(10 * SECOND));

    const { body } = await listOrders(shop.key).expect(200);

    expect(body.orders.map((o) => o.id)).toEqual([String(mine._id)]);
  });

  it('on an empty page gives now - 5 s, or echoes a cursor that is later than that', async () => {
    const { key } = await connectedShop();

    const before = Date.now();
    const first = await listOrders(key).expect(200);
    expect(first.body.orders).toEqual([]);
    expect(first.body.has_more).toBe(false);
    expect(first.body.next_cursor.after_id).toBeNull();
    expect(new Date(first.body.next_cursor.updated_since).getTime()).toBeGreaterThanOrEqual(
      before - 5 * SECOND - 50
    );

    const future = new Date(Date.now() + 60 * SECOND).toISOString();
    const afterId = '0123456789abcdef01234567';
    const echoed = await listOrders(key, `?updated_since=${future}&after_id=${afterId}`).expect(
      200
    );
    expect(echoed.body).toEqual({
      orders: [],
      next_cursor: { updated_since: future, after_id: afterId },
      has_more: false,
    });

    const onlySince = await listOrders(key, `?updated_since=${future}`).expect(200);
    expect(onlySince.body.next_cursor).toEqual({ updated_since: future, after_id: null });
  });

  it.each([
    'limit=0',
    'limit=101',
    'limit=1.5',
    'updated_since=yesterday',
    'after_id=0123456789abcdef01234567',
    'updated_since=2026-12-06T10:00:00.000Z&after_id=nope',
    'other=1',
  ])('refuses %s', async (query) => {
    const { key } = await connectedShop();

    const response = await listOrders(key, `?${query}`).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PUT /api/pos/v1/orders/:id/status', () => {
  async function shopWithOrder(fields = {}, name = undefined) {
    const shop = await connectedShop(name);
    const customer = await createUser();
    const product = await makeProduct(shop.business);
    const order = await directOrder(shop.business, customer.user, [{ product }], fields);
    return { ...shop, customer, product, order };
  }

  it('moves pending to confirmed to preparing to cancelled and answers the order', async () => {
    const { key, order } = await shopWithOrder();

    const confirmed = await setStatus(key, order._id, { status: 'confirmed' }).expect(200);
    expect(confirmed.body).toMatchObject({ id: String(order._id), status: 'confirmed' });
    expect(confirmed.body.status_history.map((h) => h.status)).toEqual(['pending', 'confirmed']);

    await setStatus(key, order._id, { status: 'preparing', reason: 'ignored' }).expect(200);

    const cancelled = await setStatus(key, order._id, {
      status: 'cancelled',
      reason: '  Out of stock  ',
    }).expect(200);
    expect(cancelled.body).toMatchObject({ status: 'cancelled', cancel_reason: 'Out of stock' });
    expect(Object.keys(cancelled.body).sort()).toEqual(
      [
        'id',
        'number',
        'status',
        'created_at',
        'updated_at',
        'customer',
        'delivery_mode',
        'delivery_fee_paisa',
        'voucher_discount_paisa',
        'total_paisa',
        'payment',
        'rider',
        'items',
        'status_history',
        'cancel_reason',
      ].sort()
    );
    expect(await Order.findById(order._id).lean()).toMatchObject({
      status: 'cancelled',
      cancel_reason: 'Out of stock',
    });
  });

  it.each(['pending', 'confirmed'])('cancels a %s order', async (status) => {
    const { key, order } = await shopWithOrder({ status });

    await setStatus(key, order._id, { status: 'cancelled', reason: 'Closed' }).expect(200);
  });

  it.each([
    ['pending', 'preparing'],
    ['confirmed', 'confirmed'],
    ['preparing', 'confirmed'],
    ['picked_up', 'cancelled'],
    ['out_for_delivery', 'preparing'],
    ['delivered', 'cancelled'],
    ['cancelled', 'confirmed'],
  ])('refuses %s -> %s with 409 and the current status', async (from, to) => {
    const { key, order } = await shopWithOrder({ status: from });

    const response = await setStatus(key, order._id, { status: to, reason: 'x' }).expect(409);

    expect(response.body).toEqual({
      error: {
        code: 'ORDER_STATUS_NOT_ALLOWED',
        message: expect.any(String),
        details: { current: from },
      },
    });
    expect((await Order.findById(order._id).lean()).status).toBe(from);
    expect(notifyUser).not.toHaveBeenCalled();
  });

  it('answers a retried move with 409 and the status it already reached', async () => {
    const { key, order } = await shopWithOrder();

    await setStatus(key, order._id, { status: 'confirmed' }).expect(200);
    const retry = await setStatus(key, order._id, { status: 'confirmed' }).expect(409);

    expect(retry.body.error.details).toEqual({ current: 'confirmed' });
  });

  it.each([
    [{ status: 'cancelled' }],
    [{ status: 'cancelled', reason: '   ' }],
    [{ status: 'cancelled', reason: 'x'.repeat(201) }],
    [{ status: 'delivered' }],
    [{ status: 'confirmed', extra: 1 }],
  ])('refuses the body %j with 400', async (body) => {
    const { key, order } = await shopWithOrder();

    const response = await setStatus(key, order._id, body).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect((await Order.findById(order._id).lean()).status).toBe('pending');
  });

  it("answers 404 for an unknown, invalid or another business's order", async () => {
    const { key } = await shopWithOrder();
    const other = await shopWithOrder({}, 'Other Shop');

    for (const id of ['0123456789abcdef01234567', 'not-an-id', String(other.order._id)]) {
      const response = await setStatus(key, id, { status: 'confirmed' }).expect(404);
      expect(response.body).toEqual({
        error: { code: 'ORDER_NOT_FOUND', message: expect.any(String), details: {} },
      });
    }
    expect((await Order.findById(other.order._id).lean()).status).toBe('pending');
  });

  it('notifies the customer the same way as a provider change', async () => {
    const shop = await shopWithOrder();
    const second = await directOrder(shop.business, shop.customer.user, [
      { product: shop.product },
    ]);

    await setStatus(shop.key, shop.order._id, { status: 'confirmed' }).expect(200);
    await authed('put', `/orders/${second._id}/status`, shop.provider.token)
      .send({ status: 'confirmed' })
      .expect(200);

    expect(notifyUser).toHaveBeenCalledTimes(2);
    const [[posUser, posPayload], [providerUser, providerPayload]] = notifyUser.mock.calls;
    expect(posUser).toBe(String(shop.customer.user._id));
    expect(String(posPayload.reference_id)).toBe(String(shop.order._id));
    expect(providerUser).toBe(posUser);
    expect(posPayload).toMatchObject({
      type: 'delivery',
      title: providerPayload.title,
      reference_type: 'order',
      metadata: providerPayload.metadata,
    });
  });

  it('puts tracked stock back once when the POS cancels', async () => {
    const shop = await connectedShop();
    const daal = await makeProduct(shop.business);
    await pos('put', '/products/links', shop.key)
      .send({
        links: [
          { product_id: String(daal._id), size_id: null, pos_ref: 'daal', track_stock: true },
        ],
      })
      .expect(200);
    await pos('put', '/stock', shop.key)
      .send({
        sync_id: 'first',
        orders_seen_until: null,
        items: [{ product_id: String(daal._id), size_id: null, stock_quantity: 5 }],
      })
      .expect(200);
    const { token } = await createUser();
    await authed('post', '/cart', token).send({ product_id: daal._id, quantity: 2 }).expect(200);
    const [order] = (await authed('post', '/order', token).send({}).expect(200)).body;
    expect(await stockOf(daal._id)).toBe(3);

    await setStatus(shop.key, order._id, { status: 'cancelled', reason: 'No stock' }).expect(200);
    await setStatus(shop.key, order._id, { status: 'cancelled', reason: 'No stock' }).expect(409);

    expect(await stockOf(daal._id)).toBe(5);
    expect(await Order.findById(order._id).lean()).toMatchObject({ stock_restored: true });
  });

  it('leaves the provider route as it was: any status, no cancel reason', async () => {
    const { provider, order } = await shopWithOrder({ status: 'picked_up' });

    await authed('put', `/orders/${order._id}/status`, provider.token)
      .send({ status: 'cancelled' })
      .expect(200);
    const { order: second, provider: owner } = await shopWithOrder({}, 'Other Shop');
    await authed('put', `/orders/${second._id}/status`, owner.token)
      .send({ status: 'delivered' })
      .expect(200);

    expect(await Order.findById(order._id).lean()).toMatchObject({
      status: 'cancelled',
      cancel_reason: null,
    });
    expect((await Order.findById(second._id).lean()).status).toBe('delivered');
  });
});
