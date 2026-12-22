/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { code128, code128Values, ean13, eanCheckDigit, isEan13, productBarcode } from '../barcode';

test('EAN-13 check digit and pattern', () => {
  assert.equal(eanCheckDigit('590123412345'), 7);
  assert.equal(eanCheckDigit('890123456789'), 0);
  assert.ok(isEan13('5901234123457'));
  assert.ok(!isEan13('5901234123458'));
  const m = ean13('5901234123457');
  assert.equal(m.length, 95);
  assert.ok(m.startsWith('101') && m.endsWith('101'));
  assert.equal(m.slice(45, 50), '01010');
  // first digit 5 → parity LGGLLG; digit 9 in L = 0001011
  assert.equal(m.slice(3, 10), '0001011');
});

test('Code 128 values and checksum', () => {
  // "PJJ123C": start B, P J J 1 2 3 C, check (104 + Σ value×position) mod 103 = 55, stop
  assert.deepEqual(code128Values('PJJ123C'), [104, 48, 42, 42, 17, 18, 19, 35, 55, 106]);
  // An even run of digits uses subset C.
  assert.deepEqual(code128Values('123456'), [105, 12, 34, 56, (105 + 12 + 34 * 2 + 56 * 3) % 103, 106]);
  // Letters then 4+ digits: switch to C.
  const v = code128Values('SKU-12345');
  assert.equal(v[0], 104);
  assert.ok(v.includes(99));
  const bars = code128('SKU-12345');
  assert.match(bars, /^[01]+$/);
  assert.ok(bars.endsWith('1100011101011'));   // stop pattern 2331112 → 11 000 111 0 1 0 11
});

test('product barcode picks EAN-13, else Code 128 of barcode or SKU', () => {
  assert.equal(productBarcode({ barcode: '2000045940543', sku: 'X' }).kind, eanCheckDigit('200004594054') === 3 ? 'ean13' : 'code128');
  assert.equal(productBarcode({ barcode: null, sku: 'KURTI-01' }).kind, 'code128');
  assert.equal(productBarcode({ barcode: null, sku: 'KURTI-01' }).text, 'KURTI-01');
});

test('receipt-printer labels use the printer barcode command, one cut per copy', async () => {
  const { labels } = await import('../escpos');
  const bytes = Array.from(labels({ name: 'Linen Shirt White', price: 89900, mrp: 99900, sku: 'LIN-1' }, { kind: 'ean13', text: '2000045940543' }, 3, 32,
    { price: true, mrp: true, shop: 'Kovai Fashions' }).toBytes());
  const text = String.fromCharCode(...bytes);
  const gsK = bytes.reduce((n, b, i) => n + (b === 0x1d && bytes[i + 1] === 0x6b && bytes[i + 2] === 67 ? 1 : 0), 0);
  const cuts = bytes.reduce((n, b, i) => n + (b === 0x1d && bytes[i + 1] === 0x56 ? 1 : 0), 0);
  assert.equal(gsK, 3);
  assert.equal(cuts, 3);
  assert.ok(text.includes('2000045940543'));
  assert.ok(text.includes('Rs.899.00') && text.includes('MRP Rs.999.00'));
  const c128 = Array.from(labels({ name: 'X', price: 100, mrp: null, sku: 'KURTI-01' }, { kind: 'code128', text: 'KURTI-01' }, 1).toBytes());
  const at = c128.findIndex((b, i) => b === 0x1d && c128[i + 1] === 0x6b);
  assert.deepEqual(c128.slice(at, at + 6), [0x1d, 0x6b, 73, 10, 0x7b, 0x42]);   // {B + 8 characters
});
