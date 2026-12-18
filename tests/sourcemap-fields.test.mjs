import test from 'node:test';
import assert from 'node:assert/strict';
import { sandbox, normalizedRequests } from './harness.mjs';

for (const kind of ['current', 'minified']) {
  test(`${kind}: appVersion / release maps to bean.app_ver and query param`, async () => {
    const env = sandbox(kind);
    try {
      const sdk = env.create({
        appVersion: '2.3.1-a1b2c3',
        enableWhitelist: false,
        enableRateConfig: false,
      });
      await env.clock.tickAsync(700);
      sdk.error('versioned error');
      await env.clock.tickAsync(100);
      const reqs = normalizedRequests(env.requests).filter((r) => r.url.endsWith('/collect'));
      assert.ok(reqs.length > 0);
      assert.equal(reqs[0].query.app_ver, '2.3.1-a1b2c3');

      sdk.setConfig({ release: '2.4.0' });
      sdk.error('updated version');
      await env.clock.tickAsync(100);
      const reqs2 = normalizedRequests(env.requests).filter((r) => r.url.endsWith('/collect'));
      assert.equal(reqs2[reqs2.length - 1].query.app_ver, '2.4.0');

      sdk.setConfig({ appVersion: '' });
      assert.equal(Object.hasOwn(sdk.bean, 'app_ver'), false);
    } finally {
      env.close();
    }
  });

  test(`${kind}: window.onerror & unhandledrejection report structured errorMsg, trace and debugIds`, async () => {
    const env = sandbox(kind);
    try {
      env.run(`
        window._debugIds = {
          'Error\\n    at https://cdn.example.test/assets/order-a8f2c1.js:1:10': '550e8400-e29b-41d4-a716-446655440000',
          'Error\\n    at https://cdn.example.test/assets/unused-111111.js:1:10': '99999999-9999-4999-8999-999999999999'
        };
      `);
      env.create({
        onError: true,
        appVersion: '1.0.0',
        enableWhitelist: false,
        enableRateConfig: false,
      });
      await env.clock.tickAsync(700);
      env.run(`
        var err = new Error('Cannot read properties of undefined');
        err.stack = 'TypeError: Cannot read properties of undefined\\n    at submit (https://cdn.example.test/assets/order-a8f2c1.js:1:2345)';
        window.dispatchEvent(new ErrorEvent('error', {
          message: err.message,
          error: err,
          filename: 'https://cdn.example.test/assets/order-a8f2c1.js',
          lineno: 1,
          colno: 2345
        }));
        var rejErr = new Error('promise boom');
        rejErr.stack = 'Error: promise boom\\n    at fetchOrder (https://cdn.example.test/assets/order-a8f2c1.js:1:999)';
        var rejection = new Event('unhandledrejection');
        rejection.reason = rejErr;
        window.dispatchEvent(rejection);
      `);
      await env.clock.tickAsync(100);
      const collects = normalizedRequests(env.requests).filter((r) => r.url.endsWith('/collect'));
      assert.ok(collects.length > 0);
      const body = collects[0].body;
      const errIdx = body.level.indexOf('4');
      const rejIdx = body.level.indexOf('8');
      assert.notEqual(errIdx, -1);
      assert.notEqual(rejIdx, -1);
      assert.equal(body.errorMsg[errIdx], 'Cannot read properties of undefined');
      assert.ok(body.trace[errIdx].includes('order-a8f2c1.js:1:2345'));
      assert.deepEqual(JSON.parse(body.debugIds[errIdx]), {
        'https://cdn.example.test/assets/order-a8f2c1.js': '550e8400-e29b-41d4-a716-446655440000',
      });
      assert.ok(body.trace[rejIdx].includes('order-a8f2c1.js:1:999'));
      assert.deepEqual(JSON.parse(body.debugIds[rejIdx]), {
        'https://cdn.example.test/assets/order-a8f2c1.js': '550e8400-e29b-41d4-a716-446655440000',
      });
    } finally {
      env.close();
    }
  });
}
