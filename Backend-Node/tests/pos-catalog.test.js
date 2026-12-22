const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');
const Product = require('../src/modules/products/product.model');

useTestDatabase();

const authed = (method, path, token) =>
  request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`);

const pos = (method, path, key) => request(app)[method](`/api/pos/v1${path}`).set('X-Pos-Key', key);

/** A business with POS switched on and connected, and its key. */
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
  return { business, provider, key: response.body.data.key };
}

const atta = (fields = {}) => ({
  pos_product_ref: 'p-atta',
  title: 'Atta',
  type: 'Flour',
  is_active: true,
  sizes: [
    { pos_ref: 'p-atta:u-1kg', name: '1 kg', price_paisa: 15000, barcode: '2000000000015' },
    { pos_ref: 'p-atta:u-500g', name: '500 g', price_paisa: 7600 },
  ],
  ...fields,
});

const sync = (key, items) => pos('put', '/products/catalog', key).send({ items });

describe('PUT /api/pos/v1/products/catalog', () => {
  it('creates a hidden product with linked sizes, out of stock until the first stock push', async () => {
    const { business, key } = await connectedShop();

    const response = await sync(key, [atta()]).expect(200);

    const [result] = response.body.items;
    expect(result).toMatchObject({ pos_product_ref: 'p-atta', created: true });
    expect(result.sizes.map((size) => size.linked)).toEqual([true, true]);

    const product = await Product.findById(result.product_id).lean();
    expect(product).toMatchObject({
      business_id: business._id,
      title: 'Atta',
      description: 'Atta',
      type: 'Flour',
      price: 150,
      is_active: false,
      pos_managed: true,
      pos_product_ref: 'p-atta',
      pos_ref: null,
    });
    expect(product.sizes.map((size) => [size.name, size.price, size.track_stock, size.stock_quantity]))
      .toEqual([
        ['1 kg', 150, true, 0],
        ['500 g', 76, true, 0],
      ]);
    expect(result.sizes[0].size_id).toBe(String(product.sizes[0]._id));
    expect(product.sizes[0].barcode).toBe('2000000000015');
  });

  it('keeps a product with one size as a single item', async () => {
    const { key } = await connectedShop();

    const response = await sync(key, [
      atta({ title: 'Surf Excel', sizes: [{ pos_ref: 'p-surf:u-1', name: '1 pc', price_paisa: 45000 }] }),
    ]).expect(200);

    const product = await Product.findById(response.body.items[0].product_id).lean();
    expect(product).toMatchObject({ price: 450, pos_ref: 'p-surf:u-1', track_stock: true, stock_quantity: 0 });
    expect(product.sizes).toEqual([]);
    expect(response.body.items[0].sizes).toEqual([{ pos_ref: 'p-surf:u-1', size_id: null, linked: true }]);
  });

  it('updates names, prices and sizes again without touching photo, description, discount or stock', async () => {
    const { key } = await connectedShop();
    const first = await sync(key, [atta()]).expect(200);
    const productId = first.body.items[0].product_id;
    const sizeId = first.body.items[0].sizes[0].size_id;
    await Product.updateOne(
      { _id: productId },
      {
        image: 'atta.jpg',
        description: 'Fresh chakki atta',
        discount: 5,
        is_active: true,
        'sizes.0.stock_quantity': 12,
      }
    );

    const again = await sync(key, [
      atta({
        title: 'Chakki Atta',
        sizes: [
          { pos_ref: 'p-atta:u-1kg', name: '1 kg', price_paisa: 16000 },
          { pos_ref: 'p-atta:u-5kg', name: '5 kg', price_paisa: 78000 },
        ],
      }),
    ]).expect(200);

    expect(again.body.items[0]).toMatchObject({ product_id: productId, created: false });
    const product = await Product.findById(productId).lean();
    expect(product).toMatchObject({
      title: 'Chakki Atta',
      price: 160,
      image: 'atta.jpg',
      description: 'Fresh chakki atta',
      discount: 5,
      is_active: true,
    });
    // The 1 kg size keeps its id and stock; 500 g is gone; 5 kg is new and out of stock.
    expect(product.sizes.map((size) => [String(size._id) === sizeId, size.name, size.price, size.stock_quantity]))
      .toEqual([
        [true, '1 kg', 160, 12],
        [false, '5 kg', 780, 0],
      ]);
  });

  it('keeps sizes the shop added by hand', async () => {
    const { key } = await connectedShop();
    const first = await sync(key, [atta()]).expect(200);
    const productId = first.body.items[0].product_id;
    await Product.updateOne({ _id: productId }, { $push: { sizes: { name: 'Gift pack', price: 999 } } });

    await sync(key, [atta()]).expect(200);

    const product = await Product.findById(productId).lean();
    expect(product.sizes.map((size) => size.name)).toEqual(['1 kg', '500 g', 'Gift pack']);
  });

  it('hides a product the POS stops selling and shows it again later', async () => {
    const { key } = await connectedShop();
    const first = await sync(key, [atta()]).expect(200);
    const productId = first.body.items[0].product_id;
    await Product.updateOne({ _id: productId }, { is_active: true });

    await sync(key, [atta({ is_active: false })]).expect(200);
    expect(await Product.findById(productId).lean()).toMatchObject({ is_active: false, pos_hidden: true });

    await sync(key, [atta()]).expect(200);
    expect(await Product.findById(productId).lean()).toMatchObject({ is_active: true, pos_hidden: false });
  });

  it('does not show a new product the shop has not shown yet', async () => {
    const { key } = await connectedShop();
    const first = await sync(key, [atta()]).expect(200);

    await sync(key, [atta()]).expect(200);

    expect(await Product.findById(first.body.items[0].product_id).lean()).toMatchObject({
      is_active: false,
      pos_hidden: false,
    });
  });

  it('updates only the name and the linked prices of a product made by hand', async () => {
    const { business, key } = await connectedShop();
    const handMade = await Product.create({
      title: 'Atta 10kg bag',
      description: 'Our best atta',
      type: 'grocery',
      price: 1400,
      business_id: business._id,
      sizes: [
        { name: '1 kg', price: 140, pos_ref: 'p-atta:u-1kg', track_stock: true, stock_quantity: 4 },
        { name: 'Family', price: 900 },
      ],
    });

    const response = await sync(key, [atta({ product_id: String(handMade._id) })]).expect(200);

    expect(response.body.items[0]).toMatchObject({ product_id: String(handMade._id), created: false });
    expect(response.body.items[0].sizes.map((size) => size.linked)).toEqual([true, false]);
    const product = await Product.findById(handMade._id).lean();
    expect(product).toMatchObject({
      title: 'Atta',
      type: 'grocery',
      price: 1400,
      description: 'Our best atta',
      pos_managed: false,
      pos_product_ref: 'p-atta',
    });
    expect(product.sizes.map((size) => [size.name, size.price, size.stock_quantity ?? null])).toEqual([
      ['1 kg', 150, 4],
      ['Family', 900, null],
    ]);
  });

  it('answers per item, so one bad item does not stop the others', async () => {
    const { business, key } = await connectedShop();
    const other = await Product.create({
      title: 'Rice',
      description: 'Rice',
      type: 'grocery',
      price: 300,
      business_id: business._id,
      pos_ref: 'p-atta:u-1kg',
      track_stock: true,
      stock_quantity: 0,
    });

    const response = await sync(key, [
      atta(),
      atta({
        pos_product_ref: 'p-daal',
        title: 'Daal',
        sizes: [{ pos_ref: 'p-daal:u-1kg', name: '1 kg', price_paisa: 48000 }],
      }),
      atta({ pos_product_ref: 'p-oil', product_id: '6750a1b2c3d4e5f6a7b8c9d0' }),
    ]).expect(200);

    const [clash, daal, missing] = response.body.items;
    expect(clash).toEqual({
      pos_product_ref: 'p-atta',
      error: {
        code: 'POS_REF_IN_USE',
        message: 'A size is linked to another product',
        product_id: String(other._id),
      },
    });
    expect(daal).toMatchObject({ pos_product_ref: 'p-daal', created: true });
    expect(missing.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('never touches another business', async () => {
    const shopA = await connectedShop('Shop A');
    const shopB = await connectedShop('Shop B');
    const first = await sync(shopA.key, [atta()]).expect(200);

    const response = await sync(shopB.key, [
      atta({ pos_product_ref: 'p-other', product_id: first.body.items[0].product_id }),
    ]).expect(200);

    expect(response.body.items[0].error.code).toBe('PRODUCT_NOT_FOUND');
    expect(await Product.countDocuments({ business_id: shopB.business._id })).toBe(0);
  });

  it('rejects bad bodies and needs the key', async () => {
    const { key } = await connectedShop();

    await pos('put', '/products/catalog', 'wrong').send({ items: [atta()] }).expect(401);
    const repeated = await sync(key, [atta(), atta()]).expect(400);
    expect(repeated.body.error.code).toBe('VALIDATION_ERROR');
    await sync(key, [atta({ sizes: [] })]).expect(400);
    await sync(key, [atta({ extra: true })]).expect(400);
  });

  it('hides the POS product reference from customers', async () => {
    const { key } = await connectedShop();
    const first = await sync(key, [atta()]).expect(200);

    const product = await Product.findById(first.body.items[0].product_id);
    const json = product.toJSON();
    expect(json.pos_product_ref).toBeUndefined();
    expect(json.sizes[0].pos_ref).toBeUndefined();
  });
});
