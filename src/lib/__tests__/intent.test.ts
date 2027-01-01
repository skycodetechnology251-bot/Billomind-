import assert from 'node:assert/strict';
import { test } from 'node:test';

import { intentToUrl } from '../intent';

test('PhonePe intent becomes a upi link with the fallback', () => {
  const r = intentToUrl('intent://pay?pa=shop@okaxis&am=499.00&cu=INR#Intent;scheme=upi;package=com.phonepe.app;S.browser_fallback_url=https%3A%2F%2Fapi.razorpay.com%2Fx;end');
  assert.equal(r.url, 'upi://pay?pa=shop@okaxis&am=499.00&cu=INR');
  assert.equal(r.fallback, 'https://api.razorpay.com/x');
  assert.equal(r.packageName, 'com.phonepe.app');
});

test('plain upi and tel links pass through', () => {
  assert.deepEqual(intentToUrl('upi://pay?pa=a@b'), { url: 'upi://pay?pa=a@b' });
  assert.deepEqual(intentToUrl('tel:123'), { url: 'tel:123' });
});

test('intent for Google Pay scheme', () => {
  assert.equal(intentToUrl('intent://upi/pay?pa=a@b#Intent;scheme=tez;package=com.google.android.apps.nbu.paisa.user;end').url, 'tez://upi/pay?pa=a@b');
});
