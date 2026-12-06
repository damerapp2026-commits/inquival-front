const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { mkdtemp, rm } = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');

const id = n => String(n).padStart(24, '0');
const product = (n, name, extra = {}) => ({ id: id(n + 100), name, unit: 'LITRO', isActive: true,
  taxType: 'GRAVADO', prices: [{ priceTierId: 'price', price: 59 }], ...extra });
const target = product(10000, 'Ácido húmico Premium x 1 L', { activeIngredient: 'Extracto orgánico' });
const catalog = [
  ...Array.from({ length: 10000 }, (_, n) => product(n, n < 40 ? `Abono ${String(n + 1).padStart(2, '0')}` : `Producto ${n}`)),
  target,
  product(10001, 'Abono inactivo', { isActive: false }),
];

async function fixture(browser, { mobile = false, editing = false, fail = false, delay = false } = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'America/Lima',
    viewport: { width: mobile ? 390 : 1440, height: 1000 } });
  await context.addInitScript(() => localStorage.setItem('token', 'quote-product-search-fixture'));
  const reads = [], writes = [], errors = [], state = { fail };
  let release;
  const gate = delay ? new Promise(resolve => { release = resolve; }) : Promise.resolve();
  const quote = { id: id(30), quoteNumber: 'COT-00000001', series: 'COT', number: 1,
    companyId: id(20), fiscalEntityId: id(21), sellerId: id(10), clientName: 'Cliente de prueba',
    currency: 'PEN', paymentMethod: 'CONTADO', status: 'PENDING', total: 59,
    issueDate: '2026-12-05T05:00:00Z', validUntil: '2026-12-20T05:00:00Z',
    items: [{ productId: catalog[0].id, companyId: id(20), priceTier: 'price', quantity: 1, unitPrice: 59, subtotal: 59 }] };
  await context.route('**/api/**', async route => {
    const request = route.request(), url = new URL(request.url()), ep = url.pathname.replace(/^\/api/, '');
    let data = [];
    if (request.method() !== 'GET') {
      assert.ok((ep === '/quotes' && request.method() === 'POST') || (ep === `/quotes/${quote.id}` && request.method() === 'PUT'), ep);
      const payload = request.postDataJSON(); writes.push(payload);
      data = { ...quote, ...payload };
    } else if (ep === '/branches') data = [{ id: id(1), name: 'Principal', isActive: true, isDefault: true }];
    else if (ep === '/auth/me') data = { id: id(10), role: 'ADMIN', fullName: 'Responsable prueba', isActive: true };
    else if (ep === '/users') data = { data: [{ id: id(10), fullName: 'Responsable prueba', isActive: true }], total: 1 };
    else if (ep === '/companies') data = [{ id: id(20), name: 'Almacén prueba', isActive: true }];
    else if (ep === '/fiscal-entities') data = [{ id: id(21), legalName: 'Empresa prueba', ruc: '20111111111', isActive: true }];
    else if (ep === '/price-tiers') data = [{ id: 'price', name: 'Minorista', isActive: true, priority: 1 }];
    else if (ep === '/products') {
      const page = Number(url.searchParams.get('page') || 1), limit = Number(url.searchParams.get('limit') || 20);
      reads.push(page);
      if (page === 2) await gate;
      if (state.fail) return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: ['Fallo de prueba'] }) });
      data = { data: catalog.slice((page - 1) * limit, page * limit), total: catalog.length };
    } else if (ep === `/quotes/${quote.id}`) data = quote;
    else if (ep === '/quotes' || ep === '/clients') data = { data: [], total: 0 };
    else if (ep === '/business-settings') data = {};
    else if (ep === '/accounts-payable/alerts') data = { overdue: [], upcoming: [] };
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data }) });
  });
  const page = await context.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  return { context, page, reads, writes, errors, state, release, editing };
}

async function open(f, base) {
  await f.page.goto(`${base}/quotes/${f.editing ? `${id(30)}/edit` : 'new'}`);
  if (!f.editing) {
    await f.page.getByPlaceholder('Distribuidora Los Andes S.A.C.').fill('Cliente de prueba');
    await f.page.getByRole('button', { name: 'Agregar primera línea', exact: true }).click();
  }
  const search = f.page.getByPlaceholder('Buscar producto por nombre o principio activo…');
  await search.scrollIntoViewIfNeeded();
  return search;
}

async function main() {
  const { createServer } = await import('vite');
  const cacheDir = await mkdtemp(path.join(os.tmpdir(), 'inquival-quote-product-search-'));
  const server = await createServer({ root: path.resolve(__dirname, '..'), cacheDir, server: { host: '127.0.0.1', port: 0 } });
  let browser;
  try {
    await server.listen(); const base = server.resolvedUrls.local[0].replace(/\/$/, '');
    browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
    for (const options of [{ delay: true }, { mobile: true }, { editing: true }]) {
      const f = await fixture(browser, options), { page } = f;
      try {
        const search = await open(f, base);
        await search.fill('abono');
        if (options.delay) {
          await page.getByText('Cargando productos…', { exact: true }).waitFor();
          f.release();
        }
        await page.getByText('40 producto(s) encontrado(s)', { exact: true }).waitFor();
        const results = page.getByRole('region', { name: 'Resultados de productos', exact: true });
        assert.equal(await results.getByRole('button').count(), 40);
        await results.getByRole('button', { name: /^Abono 40 / }).click();
        assert.equal(await search.inputValue(), 'Abono 40');
        await search.fill('  ORGANICO   acido ');
        await results.getByRole('button', { name: /Ácido húmico Premium/ }).waitFor();
        assert.equal(await results.getByRole('button').count(), 1);
        await search.fill('sin coincidencias');
        await results.getByText('No hay productos activos que coincidan con la búsqueda.', { exact: true }).waitFor();
        await search.fill('acido humico');
        await results.getByRole('button', { name: /Ácido húmico Premium/ }).click();
        assert.equal(await search.inputValue(), target.name);
        const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Productos y servicios', exact: true }) });
        await section.getByRole('spinbutton').first().fill('2');
        assert.equal(await section.getByRole('spinbutton').nth(1).inputValue(), '59');
        await page.getByRole('button', { name: f.editing ? 'Actualizar cotización' : 'Guardar cotización', exact: true }).click();
        await page.waitForURL(`${base}/quotes`);
        assert.equal(f.writes.length, 1);
        assert.deepEqual(f.writes[0].items, [{ productId: target.id, companyId: id(20), quantity: 2, priceTier: 'price', unitPrice: 59 }]);
        assert.ok(f.reads.includes(2), 'The product after the first 10,000 must be fetched');
        assert.deepEqual(f.errors, []);
        console.log(`PASS ${f.editing ? 'edit' : options.mobile ? 'mobile' : 'desktop'}: all matches, accents/terms, pagination and saved product/price`);
      } finally { f.release?.(); await f.context.close(); }
    }
    const failed = await fixture(browser, { fail: true });
    try {
      const search = await open(failed, base);
      await search.fill('abono');
      await failed.page.getByText('No se pudieron cargar los productos.', { exact: true }).waitFor();
      assert.equal(await failed.page.getByText('No hay productos activos que coincidan con la búsqueda.', { exact: true }).count(), 0);
      failed.state.fail = false;
      await failed.page.getByRole('button', { name: 'Reintentar', exact: true }).click();
      await failed.page.getByText('40 producto(s) encontrado(s)', { exact: true }).waitFor();
      assert.deepEqual(failed.writes, []);
      assert.deepEqual(failed.errors, []);
      console.log('PASS loading failures are visible and retry restores the complete catalogue');
    } finally { await failed.context.close(); }
  } finally {
    await browser?.close(); await server.close(); await rm(cacheDir, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
