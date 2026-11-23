const assert = require('node:assert/strict');
const test = require('node:test');
const app = require('../dist/app').default;

test('API process responds on the root health endpoint', async () => {
  const server = app.listen(0);
  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /server is running/i);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('unknown API routes return the standard not-found response', async () => {
  const server = app.listen(0);
  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/__smoke_test_missing`);
    assert.equal(response.status, 404);
    const body = await response.json();
    assert.equal(body.success, false);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
