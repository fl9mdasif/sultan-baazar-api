const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const config = require('../dist/app/config').default;
const { User } = require('../dist/app/modules/auth/model.auth');
const { authServices } = require('../dist/app/modules/auth/service.auth');
const mongoose = require('mongoose');

const withStubbedUsers = async (existing, run) => {
  const originalCreate = User.create;
  const originalExists = User.exists;
  const originalConfig = {
    jwt_access_secret: config.jwt_access_secret,
    jwt_access_expires_in: config.jwt_access_expires_in,
    jwt_refresh_secret: config.jwt_refresh_secret,
    jwt_refresh_expires_in: config.jwt_refresh_expires_in,
  };
  const state = { created: undefined };
  config.jwt_access_secret = 'test-access-secret';
  config.jwt_access_expires_in = '15m';
  config.jwt_refresh_secret = 'test-refresh-secret';
  config.jwt_refresh_expires_in = '7d';
  User.exists = async () => (existing ? { _id: 'existing' } : null);
  User.create = async (payload) => {
    state.created = payload;
    return { _id: '507f1f77bcf86cd799439011', ...payload };
  };
  try {
    return await run(state);
  } finally {
    User.create = originalCreate;
    User.exists = originalExists;
    Object.assign(config, originalConfig);
  }
};

test('guest checkout without an email keeps an isolated placeholder identity', async () => {
  await withStubbedUsers(false, async (state) => {
    const result = await authServices.guestCheckout(undefined, 'Customer Name', '01700000000');
    assert.equal(state.created.isGuest, true);
    assert.equal(state.created.role, 'user');
    assert.match(state.created.email, /^guest_[a-f0-9-]+@guest\.invalid$/);
    assert.equal(state.created.notifyEmail, undefined);
    assert.notEqual(state.created.password, '123456');
    assert.equal(result.user.email, state.created.email);
    assert.ok(result.accessToken);
    assert.ok(result.refreshToken);
  });
});

test('guest checkout with an unused email creates the account under that email with an unknown random password', async () => {
  await withStubbedUsers(false, async (state) => {
    await authServices.guestCheckout('  Customer@Example.com ', 'Customer Name', '01700000000');
    assert.equal(state.created.email, 'customer@example.com');
    assert.equal(state.created.isGuest, true);
    assert.equal(state.created.notifyEmail, undefined);
    assert.match(state.created.password, /^[a-f0-9]{64}$/);
  });
});

test('guest checkout never takes over an account that already owns the email', async () => {
  await withStubbedUsers(true, async (state) => {
    await authServices.guestCheckout('customer@example.com', 'Customer Name', '01700000000');
    assert.match(state.created.email, /^guest_[a-f0-9-]+@guest\.invalid$/);
    assert.equal(state.created.notifyEmail, 'customer@example.com');
    assert.equal(state.created.isGuest, true);
  });
});

test('checkout does not disclose a reusable default password', () => {
  const checkoutPage = fs.readFileSync(
    path.resolve(__dirname, '../../sultan-bazar-client/app/checkout/page.tsx'),
    'utf8',
  );

  assert.doesNotMatch(checkoutPage, /Default Password/i);
  assert.doesNotMatch(checkoutPage, /123456/);
  assert.match(checkoutPage, /Guest Checkout/);
});

test('guest checkout persists an isolated identity in the test database', { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  assert.ok(process.env.NODE_ENV === 'test', 'Database tests require NODE_ENV=test');
  assert.ok(process.env.TEST_DATABASE_URL, 'TEST_DATABASE_URL must be configured');
  assert.match(new URL(process.env.TEST_DATABASE_URL).pathname, /test/i, 'Refusing to write unless the database name includes test');
  await mongoose.connect(process.env.TEST_DATABASE_URL);
  t.after(async () => {
    await mongoose.disconnect();
  });

  const result = await authServices.guestCheckout('customer@example.com', 'Customer Name', '01700000000');
  const guest = await User.findById(result.user._id).lean();

  try {
    assert.ok(guest);
    assert.equal(guest.isGuest, true);
    assert.equal(guest.role, 'user');
    assert.match(guest.email, /^guest_[a-f0-9-]+@guest\.invalid$/);
    assert.notEqual(guest.email, 'customer@example.com');
    assert.notEqual(guest.password, '123456');
  } finally {
    await User.deleteOne({ _id: result.user._id });
  }
});

test('blocked users cannot log in', { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  assert.ok(process.env.NODE_ENV === 'test', 'Database tests require NODE_ENV=test');
  assert.match(new URL(process.env.TEST_DATABASE_URL).pathname, /test/i, 'Refusing to write unless the database name includes test');
  await mongoose.connect(process.env.TEST_DATABASE_URL);
  t.after(async () => mongoose.disconnect());
  const email = `auth-test-${Date.now()}@example.test`;
  const user = await User.create({ username: `auth_test_${Date.now()}`, email, password: 'TemporaryPassword123!', contactNumber: '01700000000', role: 'user' });
  try {
    await User.findByIdAndUpdate(user._id, { isBlocked: true });
    await assert.rejects(() => authServices.loginUser({ email, password: 'TemporaryPassword123!' }), /blocked/i);
  } finally {
    await User.deleteOne({ _id: user._id });
  }
});
