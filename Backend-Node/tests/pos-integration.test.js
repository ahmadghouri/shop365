const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');
const PosConnection = require('../src/modules/pos-integration/pos-connection.model');
const { hashKey } = require('../src/modules/pos-integration/pos-key');

useTestDatabase();

const KEY_PATTERN = /^s365pos_[0-9A-Za-z]{8}_[0-9A-Za-z]{40}$/;

const authed = (method, path, token) =>
  request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`);

const me = (key) => {
  const call = request(app).get('/api/pos/v1/me');
  return key === undefined ? call : call.set('X-Pos-Key', key);
};

const setAllowed = (admin, business, allowed) =>
  authed('put', `/admin/providers/${business._id}/pos`, admin.token).send({ allowed });

const own = (method, action, provider) =>
  authed(method, `/restaurantAdmin/pos-connection${action}`, provider.token);

/** An admin, a business with POS switched on, its provider, and the provider's key. */
async function connectedShop() {
  const admin = await createUser({ role: UserRole.ADMIN, name: 'Super Admin' });
  const business = await createBusiness();
  const provider = await createUser({ role: UserRole.RESTAURANT_ADMIN, business_id: business._id });
  await setAllowed(admin, business, true).expect(200);
  const response = await own('post', '/connect', provider).expect(200);
  return { admin, business, provider, key: response.body.data.key };
}

describe('GET /api/pos/v1/me', () => {
  it('names the business of the key, in the contract shape', async () => {
    const { business, key } = await connectedShop();

    const response = await me(key).expect(200);

    expect(response.body).toEqual({
      business: { id: String(business._id), name: 'Madina Super Store', status: 'active' },
      connection: { status: 'allowed', allowed_at: expect.any(String) },
      server_time: expect.any(String),
    });
    expect((await PosConnection.findOne().lean()).last_seen_at).toBeInstanceOf(Date);
  });

  it.each([
    ['no key', undefined],
    ['a malformed key', 'not-a-key'],
    ['an unknown prefix', 's365pos_ZZZZZZZZ_0123456789012345678901234567890123456789'],
  ])('rejects %s', async (_, key) => {
    await connectedShop();

    const response = await me(key).expect(401);

    expect(response.body).toEqual({
      error: { code: 'POS_KEY_INVALID', message: 'Invalid POS key', details: {} },
    });
  });

  it('rejects the right prefix with a wrong secret', async () => {
    const { key } = await connectedShop();

    await me(`${key.slice(0, 17)}${'x'.repeat(40)}`).expect(401);
  });

  it('stops when the admin switches POS off, and the same key works when on again', async () => {
    const { admin, business, key } = await connectedShop();

    await setAllowed(admin, business, false).expect(200);
    const off = await me(key).expect(403);
    await setAllowed(admin, business, true).expect(200);

    expect(off.body.error.code).toBe('POS_CONNECTION_PAUSED');
    await me(key).expect(200);
  });

  it('stops a key the provider removed or replaced', async () => {
    const { provider, key } = await connectedShop();

    const renewed = await own('post', '/new-key', provider).expect(200);
    await me(key).expect(401);
    await me(renewed.body.data.key).expect(200);

    await own('post', '/disconnect', provider).expect(200);
    await me(renewed.body.data.key).expect(401);
  });

  it('says when the business is switched off', async () => {
    const { business, key } = await connectedShop();
    await business.updateOne({ status: 'inactive' });

    expect((await me(key).expect(403)).body.error.code).toBe('BUSINESS_INACTIVE');
  });

  it('answers unknown paths with the contract 404', async () => {
    const { key } = await connectedShop();

    const response = await request(app)
      .get('/api/pos/v1/nothing')
      .set('X-Pos-Key', key)
      .expect(404);

    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Not found', details: {} },
    });
  });

  it('limits a key to 120 calls a minute', async () => {
    const { key } = await connectedShop();

    for (let call = 0; call < 120; call += 1) {
      await me(key).expect(200);
    }
    const limited = await me(key).expect(429);

    expect(limited.body.error.code).toBe('RATE_LIMITED');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
  });
});

describe('admin: POS on/off per provider', () => {
  it.each([
    ['a customer', UserRole.END_USER],
    ['a provider', UserRole.RESTAURANT_ADMIN],
  ])('is closed to %s', async (_, role) => {
    const user = await createUser({ role });
    const business = await createBusiness();

    await authed('get', `/admin/providers/${business._id}/pos`, user.token).expect(401);
    await setAllowed(user, business, true).expect(401);
    expect(await PosConnection.countDocuments()).toBe(0);
  });

  it('starts off, switches on with who and when, and never shows a key', async () => {
    const admin = await createUser({ role: UserRole.ADMIN, name: 'Super Admin' });
    const business = await createBusiness();

    const before = await authed('get', `/admin/providers/${business._id}/pos`, admin.token).expect(
      200
    );
    const on = await setAllowed(admin, business, true).expect(200);

    expect(before.body.data).toEqual({
      allowed: false,
      allowed_by: null,
      allowed_at: null,
      disallowed_at: null,
      connected: false,
      key_prefix: null,
      key_created_at: null,
      disconnected_at: null,
      last_seen_at: null,
    });
    expect(on.body.message).toBe('POS switched on');
    expect(on.body.data).toMatchObject({
      allowed: true,
      allowed_by: { id: String(admin.user._id), name: 'Super Admin' },
      connected: false,
    });
    expect(on.body.data.key).toBeUndefined();
  });

  it('keeps the first switch-on time when switched on twice', async () => {
    const admin = await createUser({ role: UserRole.ADMIN });
    const business = await createBusiness();

    const first = await setAllowed(admin, business, true).expect(200);
    const second = await setAllowed(admin, business, true).expect(200);

    expect(second.body.data.allowed_at).toBe(first.body.data.allowed_at);
    expect(await PosConnection.countDocuments()).toBe(1);
  });

  it('shows the admin whether the provider connected, without the key', async () => {
    const { admin, business, key } = await connectedShop();

    const response = await authed(
      'get',
      `/admin/providers/${business._id}/pos`,
      admin.token
    ).expect(200);

    expect(response.body.data).toMatchObject({ allowed: true, connected: true });
    expect(JSON.stringify(response.body)).not.toContain(key.slice(17));
  });

  it.each([
    ['a missing value', {}],
    ['text', { allowed: 'yes' }],
  ])('rejects %s', async (_, body) => {
    const admin = await createUser({ role: UserRole.ADMIN });
    const business = await createBusiness();

    await authed('put', `/admin/providers/${business._id}/pos`, admin.token).send(body).expect(422);
  });

  it('answers 404 for an unknown or invalid business', async () => {
    const admin = await createUser({ role: UserRole.ADMIN });

    await authed('get', '/admin/providers/6750a1b2c3d4e5f6a7b8c9d0/pos', admin.token).expect(404);
    await authed('put', '/admin/providers/not-an-id/pos', admin.token)
      .send({ allowed: true })
      .expect(404);
  });
});

describe('provider: own POS connection', () => {
  it('cannot connect before the admin switches POS on', async () => {
    const business = await createBusiness();
    const provider = await createUser({
      role: UserRole.RESTAURANT_ADMIN,
      business_id: business._id,
    });

    const view = await own('get', '', provider).expect(200);
    const refused = await own('post', '/connect', provider).expect(403);

    expect(view.body.data).toMatchObject({ allowed: false, connected: false });
    expect(refused.body.message).toBe(
      'Shop365 has not switched on POS for your shop. Ask the Shop365 admin.'
    );
  });

  it('connects with a key shown once and stored only as a hash', async () => {
    const { provider, key } = await connectedShop();

    expect(key).toMatch(KEY_PATTERN);
    const stored = await PosConnection.findOne().select('+key_hash').lean();
    expect(stored.key_hash).toBe(hashKey(key));
    expect(String(stored.key_created_by)).toBe(String(provider.user._id));
    const view = await own('get', '', provider).expect(200);
    expect(view.body.data).toMatchObject({
      allowed: true,
      connected: true,
      key_prefix: key.slice(8, 16),
    });
    expect(JSON.stringify(view.body)).not.toContain(stored.key_hash);
  });

  it('answers the key with no-store, and refuses a second connect', async () => {
    const admin = await createUser({ role: UserRole.ADMIN });
    const business = await createBusiness();
    const provider = await createUser({
      role: UserRole.RESTAURANT_ADMIN,
      business_id: business._id,
    });
    await setAllowed(admin, business, true).expect(200);

    const first = await own('post', '/connect', provider).expect(200);
    const again = await own('post', '/connect', provider).expect(409);

    expect(first.headers['cache-control']).toBe('no-store');
    expect(again.body.message).toBe('Your POS already has a key. Make a new key instead');
  });

  it('needs a key before making a new one', async () => {
    const admin = await createUser({ role: UserRole.ADMIN });
    const business = await createBusiness();
    const provider = await createUser({
      role: UserRole.RESTAURANT_ADMIN,
      business_id: business._id,
    });
    await setAllowed(admin, business, true).expect(200);

    const response = await own('post', '/new-key', provider).expect(409);

    expect(response.body.message).toBe('Connect your POS first');
  });

  it('cannot make a new key while POS is switched off, but can disconnect', async () => {
    const { admin, business, provider } = await connectedShop();
    await setAllowed(admin, business, false).expect(200);

    await own('post', '/new-key', provider).expect(403);
    const off = await own('post', '/disconnect', provider).expect(200);

    expect(off.body.data).toMatchObject({ allowed: false, connected: false });
    expect(off.body.data.disconnected_at).toEqual(expect.any(String));
  });

  it('connects again after disconnecting, with a new key', async () => {
    const { provider, key } = await connectedShop();
    await own('post', '/disconnect', provider).expect(200);

    const again = await own('post', '/connect', provider).expect(200);

    expect(again.body.data.key).not.toBe(key);
    await me(again.body.data.key).expect(200);
  });

  it("only ever touches the provider's own business", async () => {
    const { key } = await connectedShop();
    const other = await createBusiness({ name: 'Other Shop' });
    const otherProvider = await createUser({
      role: UserRole.RESTAURANT_ADMIN,
      business_id: other._id,
    });

    const view = await own('get', '', otherProvider).expect(200);
    await own('post', '/disconnect', otherProvider).expect(200);

    expect(view.body.data).toMatchObject({ allowed: false, connected: false });
    await me(key).expect(200);
  });

  it('is closed to customers', async () => {
    const customer = await createUser();

    await own('get', '', customer).expect(401);
    await own('post', '/connect', customer).expect(401);
  });
});
