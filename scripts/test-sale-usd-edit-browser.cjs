const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { mkdtemp, mkdir, rm } = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const fixture = require('./fixtures/sale-usd.cjs');
const round = n => Math.round(n * 100) / 100;

async function setup(browser, base, scenario) {
  const context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Lima', viewport: { width: scenario.mobile ? 390 : 1440, height: 1000 } });
  await context.addInitScript(() => localStorage.setItem('token', 'fixture'));
  let sale = structuredClone(fixture.sale), failFirst = scenario.retry;
  if (scenario.legacy) {
    sale.items = sale.items.filter(i => i.productId !== 'product-2').map(({ unitPriceUsd, subtotalUsd, ...i }) => ({ ...i, subtotal: round(i.quantity * i.unitPrice) }));
    sale.total = 12672.22; delete sale.payments[0].amountUsd; sale.payments[0].amount = 12672.22;
  }
  if (scenario.pen) {
    sale.currency = 'PEN'; delete sale.totalUsd; delete sale.exchangeRate;
    sale.items = sale.items.slice(0, 2).map((i, index) => ({ ...i, quantity: 1, unitPrice: index ? 5 : 10, subtotal: index ? 5 : 10 }));
    sale.total = 15; sale.payments[0].amount = 15; delete sale.payments[0].amountUsd;
  }
  const writes = [], errors = [];
  await context.route('**/api/**', async route => {
    const request = route.request(), endpoint = new URL(request.url()).pathname.replace(/^\/api/, '');
    let data = [];
    if (request.method() !== 'GET') {
      assert.equal(request.method(), 'PATCH'); assert.equal(endpoint, `/sales/${sale.id}` + '/items');
      const payload = request.postDataJSON(); writes.push(payload);
      if (failFirst) { failFirst = false; return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Error de prueba al guardar' }) }); }
      const amounts = payload.items.map(i => i.quantity * i.unitPrice), rate = sale.currency === 'USD' ? sale.exchangeRate : 1;
      let usdAccumulated = 0, previousCents = 0;
      sale.items = payload.items.map((i, index) => {
        usdAccumulated += amounts[index]; const cents = Math.round(round(usdAccumulated) * rate * 100);
        const subtotal = (cents - previousCents) / 100; previousCents = cents;
        return { ...i, unitPrice: round(i.unitPrice * rate), subtotal,
          ...(sale.currency === 'USD' ? { unitPriceUsd: i.unitPrice, subtotalUsd: round(amounts[index]) } : {}) };
      });
      sale.total = round(sale.items.reduce((s, i) => s + i.subtotal, 0));
      if (sale.currency === 'USD') sale.totalUsd = round(amounts.reduce((s, n) => s + n, 0));
      sale.payments = [{ paymentMethodId: 'cash', paymentMethodName: 'Efectivo', amount: sale.total,
        ...(sale.currency === 'USD' ? { amountUsd: sale.totalUsd } : {}) }];
      data = sale;
    } else if (endpoint === '/auth/me') data = { id: 'operator', role: 'ADMIN', fullName: 'Administrador', isActive: true };
    else if (endpoint === '/branches') data = [{ id: '000000000000000000000001', name: 'Principal', isDefault: true, isActive: true }];
    else if (endpoint === '/business-settings') data = {};
    else if (endpoint === '/accounts-payable/alerts') data = { overdue: [], upcoming: [] };
    else if (endpoint === '/companies') data = [{ id: 'warehouse', name: 'Almacén prueba', isActive: true }];
    else if (endpoint === '/clients') data = { data: [{ id: 'client', name: 'AGROPECUARIA JAOS S.A.C.', isActive: true }], total: 1 };
    else if (endpoint === '/users') data = { data: [{ id: 'operator', role: 'ADMIN', fullName: 'Administrador', isActive: true }], total: 1 };
    else if (endpoint === '/products') data = { data: fixture.products, total: 5 };
    else if (endpoint === '/payment-methods') data = [{ id: 'cash', name: 'Efectivo', isActive: true }];
    else if (endpoint === '/price-tiers') data = [{ id: 'retail', name: 'Agricultor', isActive: true }];
    else if (endpoint === '/sales') data = { data: [sale], total: 1, totalAmount: sale.total };
    else if (endpoint === `/sales/${sale.id}`) data = sale;
    else if (endpoint.startsWith('/stock') && !endpoint.includes('lots')) data = { data: fixture.products.map(p => ({ productId: p.id, companyId: 'warehouse', quantity: 10000 })), total: 5 };
    else if (endpoint.includes('tipo-cambio')) data = { venta: 3.8, compra: 3.7, fecha: '2026-12-02' };
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data }) });
  });
  const page = await context.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}/sales?startDate=2026-11-01&endDate=2026-11-30`);
  await page.getByRole('button', { name: 'Ver', exact: true }).click();
  await page.getByRole('button', { name: 'Editar items', exact: true }).click();
  await page.getByRole('heading', { name: 'Editar venta NI01-00003960', exact: true }).waitFor();
  return { context, page, writes, errors };
}

async function main() {
  const { createServer } = await import('vite');
  const cacheDir = await mkdtemp(path.join(os.tmpdir(), 'inquival-usd-edit-'));
  const server = await createServer({ root: path.resolve(__dirname, '..'), cacheDir, server: { host: '127.0.0.1', port: 0 } });
  let browser;
  try {
    await server.listen(); const base = server.resolvedUrls.local[0].replace(/\/$/, '');
    browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
    await mkdir('/tmp/inquival-usd-edit-pdfs', { recursive: true });
    for (const scenario of [{ retry: true }, { mobile: true }, { legacy: true }, { pen: true }]) {
      const f = await setup(browser, base, scenario), { page } = f;
      const currency = scenario.pen ? 'PEN' : 'USD', unit = scenario.pen ? '10' : '14.16';
      assert.equal(await page.getByLabel(`Precio de Arado x L (${currency})`, { exact: true }).inputValue(), unit);
      if (!scenario.legacy) {
        const remove = scenario.pen ? 'Divino 10 CE x L' : 'Atonik x 250 ml';
        await page.getByRole('row').filter({ has: page.getByText(remove, { exact: true }) }).getByTitle('Eliminar item', { exact: true }).click();
      }
      await page.waitForFunction(({ label, value }) => Array.from(document.querySelectorAll('input')).find(input => input.getAttribute('aria-label') === label)?.value === value, { label: `Monto del pago 1 (${currency})`, value: scenario.pen ? '10' : '3656.04' });
      assert.equal(await page.getByLabel(`Monto del pago 1 (${currency})`, { exact: true }).inputValue(), scenario.pen ? '10' : '3656.04');
      await page.getByPlaceholder('Ej: corrección de precio mal ingresado, método de pago corregido...').fill('Devolución de producto solicitado');
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      if (scenario.retry) {
        await page.getByText('Error de prueba al guardar', { exact: true }).waitFor();
        assert.equal(await page.getByLabel('Precio de Arado x L (USD)', { exact: true }).inputValue(), '14.16');
        await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      }
      await page.getByRole('heading', { name: 'Editar venta NI01-00003960', exact: true }).waitFor({ state: 'hidden' });
      const payload = f.writes[f.writes.length - 1];
      assert.equal(payload.currency, currency); assert.equal(payload.items[0].unitPrice, Number(unit));
      assert.equal(payload.payments[0].amount, scenario.pen ? 10 : 3656.04);
      assert.ok(payload.items.every(i => i.productId !== 'product-2'));
      await page.getByRole('button', { name: 'Ver', exact: true }).click();
      await page.getByText(scenario.pen ? 'S/ 10.00' : '$ 3656.04', { exact: true }).first().waitFor();
      if (!scenario.pen) {
        await page.getByText('$ 14.16', { exact: true }).waitFor();
        await page.getByText('$ 3098.34', { exact: true }).waitFor();
      }
      if (scenario.retry) {
        await page.getByRole('button', { name: 'Ver comprobante', exact: true }).click();
        for (const format of ['A5', 'A4', 'Ticket 80mm']) {
          await page.getByRole('button', { name: format, exact: true }).click();
          const event = page.waitForEvent('download');
          await page.getByRole('button', { name: 'Descargar', exact: true }).click();
          const download = await event; assert.equal(await download.failure(), null);
          await download.saveAs(`/tmp/inquival-usd-edit-pdfs/nota-${format.split(' ')[0]}.pdf`);
        }
      }
      assert.deepEqual(f.errors, []); await f.context.close();
      console.log(`PASS ${scenario.pen ? 'PEN' : scenario.legacy ? 'legacy USD' : scenario.mobile ? 'mobile USD' : 'desktop USD + PDF'}: original currency, item removal, payload, totals, payment and detail`);
    }
  } finally { if (browser) await browser.close(); await server.close(); await rm(cacheDir, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
