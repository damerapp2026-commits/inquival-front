const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { saleDisplayTotal, saleItemPrice, saleItemSubtotal, salePaymentAmount, saleDisplayTaxAmounts } = require('../src/modules/sales/utils/saleCurrency.ts');
const { sale } = require('./fixtures/sale-usd.cjs');

test('USD views use original dollars for prices, payments and tax amounts', () => {
  assert.equal(saleDisplayTotal(sale), 4106.04);
  assert.equal(saleItemPrice(sale, sale.items[0]), 14.16);
  assert.equal(saleItemSubtotal(sale, sale.items[0]), 2548.8);
  assert.equal(salePaymentAmount(sale, sale.payments[0]), 4106.04);
  const tax = saleDisplayTaxAmounts(sale, () => 'GRAVADO');
  assert.equal(Math.round((tax.baseImponible + tax.igv) * 100), 410604);
  assert.ok(tax.baseImponible < 4106.04);
});

test('legacy USD items without currency fields convert from the historical rate', () => {
  const legacy = { ...sale.items[0], unitPriceUsd: undefined, subtotalUsd: undefined, subtotal: 8834.4 };
  assert.equal(saleItemPrice(sale, legacy), 14.16);
  assert.equal(saleItemSubtotal(sale, legacy), 2548.8);
  assert.equal(salePaymentAmount(sale, { amount: 14231.53 }), 4106.04);
});

test('PEN values and exempt items retain their currency and tax treatment', () => {
  const pen = { ...sale, currency: 'PEN', total: 12672.22, items: sale.items.filter(i => i.productId !== 'product-2').map(i => ({ ...i, subtotal: Math.round(i.quantity * i.unitPrice * 100) / 100 })) };
  assert.equal(saleDisplayTotal(pen), 12672.22);
  assert.equal(saleItemPrice(pen, pen.items[0]), 49.08);
  assert.equal(saleItemSubtotal(pen, pen.items[0]), 8834.4);
  const exempt = saleDisplayTaxAmounts(pen, () => 'EXONERADO');
  assert.equal(exempt.baseImponible, 12672.22); assert.equal(exempt.igv, 0);
});
