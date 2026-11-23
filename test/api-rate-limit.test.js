const assert = require('node:assert/strict');
const test = require('node:test');
const { apiRateLimit } = require('../dist/app/middlewares/apiRateLimit');

test('API rate limit permits 120 requests per client per minute and rejects the next', () => {
  const req = { ip: `rate-limit-test-${process.pid}`, socket: {} };
  let nextCalls = 0;
  let statusCode;
  let responseBody;
  const headers = {};
  const res = {
    setHeader(name, value) { headers[name] = value; },
    status(code) { statusCode = code; return this; },
    json(body) { responseBody = body; return this; },
  };

  for (let i = 0; i < 120; i += 1) apiRateLimit(req, res, () => { nextCalls += 1; });
  assert.equal(nextCalls, 120);
  assert.equal(headers['RateLimit-Remaining'], 0);

  apiRateLimit(req, res, () => { nextCalls += 1; });
  assert.equal(nextCalls, 120);
  assert.equal(statusCode, 429);
  assert.equal(responseBody.success, false);
  assert.ok(Number(headers['Retry-After']) > 0);
});
