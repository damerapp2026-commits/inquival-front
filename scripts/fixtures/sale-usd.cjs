const units = [14.16, 8.26, 9, 16.5, 31];
const quantities = [180, 24, 50, 10, 24];
const penSubtotals = [8834.14, 687.1, 1559.7, 571.89, 2578.7];
const names = ['Arado x L', 'Divino 10 CE x L', 'Atonik x 250 ml', 'Atonik x 500 ml', 'Atonik x L'];
const products = names.map((name, i) => ({ id: `product-${i}`, name, unit: 'UND', taxType: 'GRAVADO', prices: [], isActive: true }));
const sale = { id: 'sale-jaos', saleNumber: 'NI01-00003960', clientId: 'client', clientName: 'AGROPECUARIA JAOS S.A.C.',
  currency: 'USD', exchangeRate: 3.466, total: 14231.53, totalUsd: 4106.04, voucherType: 'NONE', isCredit: false, isCancelled: false,
  sellerId: 'operator', sellerName: 'Administrador', date: '2026-11-03T05:00:00Z', createdAt: '2026-11-04T16:19:58Z',
  items: units.map((p, i) => ({ productId: products[i].id, productName: names[i], companyId: 'warehouse', quantity: quantities[i],
    priceTier: 'retail', unitPrice: Math.round(p * 3.466 * 100) / 100, subtotal: penSubtotals[i], unitPriceUsd: p, subtotalUsd: p * quantities[i] })),
  payments: [{ paymentMethodId: 'cash', paymentMethodName: 'Efectivo', amount: 14231.53, amountUsd: 4106.04 }],
};
module.exports = { sale, products };
