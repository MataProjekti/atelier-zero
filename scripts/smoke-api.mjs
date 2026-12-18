/**
 * ATELIER ZERO — end-to-end API smoke test (no test framework required).
 * Exercises: catalog → guest 3D configuration → server-side pricing/compatibility →
 * guest cart → demo checkout → payment confirmation → admin refund → B2B quote PDF.
 *
 * Run against a seeded API: node scripts/smoke-api.mjs
 */
const BASE = process.env.API_BASE || 'http://127.0.0.1:4000/api/v1';
let failures = 0;
let checks = 0;

function check(condition, label, detail = '') {
  checks += 1;
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failures += 1;
    console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function api(path, { method = 'GET', body, cookie, headers = {}, raw = false } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  const cookiePair = setCookies.map((value) => value.split(';')[0]).filter((value) => !value.endsWith('='));
  const text = raw ? null : await response.text();
  let json = null;
  if (!raw && text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
  }
  return { status: response.status, json, headers: response.headers, cookiePair, buffer: raw ? await response.arrayBuffer() : null };
}

async function login(email, password) {
  const result = await api('/auth/login', { method: 'POST', body: { email, password } });
  if (result.status >= 400) throw new Error(`Login failed for ${email}: ${JSON.stringify(result.json)}`);
  return result.cookiePair.join('; ');
}

const address = {
  fullName: 'Smoke Tester',
  street: 'Rua de São Bento 210',
  city: 'Lisbon',
  postalCode: '1200-082',
  country: 'Portugal',
  phone: '+351 900 000 000',
};

async function main() {
  console.log('\n[1] Catalog');
  const products = await api('/products?limit=24');
  check(products.status === 200, 'GET /products returns 200');
  check(products.json?.total >= 7, 'seeded catalog has at least 7 published objects', `total=${products.json?.total}`);
  const halo = await api('/products/halo-n01-floor-lamp');
  check(halo.status === 200, 'GET /products/halo-n01-floor-lamp returns 200');
  check(halo.json?.configurable === true, 'Halo is configurable');
  check(halo.json?.options?.length === 5, 'Halo exposes 5 configurator options', `got ${halo.json?.options?.length}`);
  check(halo.json?.compatibilityRules?.length === 1, 'Halo exposes its compatibility rule');
  const variantId = halo.json.variants[0].id;

  console.log('\n[2] Configurator — authoritatively priced on the server');
  const baseSelection = { values: { body: 'brushed-steel', finish: 'chrome', base: 'premium-wood', accent: 'bone', components: [] }, lightingPreset: 'studio' };
  const incompatible = await api('/configurations', {
    method: 'POST',
    body: { productId: halo.json.id, selections: baseSelection, dimensions: { height: 150, diameter: 36 } },
  });
  check(incompatible.status === 400, 'incompatible Brushed Steel + Chrome is rejected (400)', `status=${incompatible.status}`);

  const selection = { values: { body: 'aluminium', finish: 'chrome', base: 'premium-wood', accent: 'signal-blue', components: ['diffuser', 'uplight'] }, lightingPreset: 'studio' };
  const created = await api('/configurations', {
    method: 'POST',
    body: { productId: halo.json.id, variantId, name: 'Smoke test configuration', selections: selection, dimensions: { height: 180, diameter: 40 } },
  });
  check(created.status === 201 || created.status === 200, 'POST /configurations creates a guest configuration', `status=${created.status} ${JSON.stringify(created.json)}`);
  const config = created.json;
  // 1480 + 0 (Al) + 45 (Chrome) + 120 (Wood) + 15 (Signal Blue) + 60 + 90 + 3*45 (height 180) + 1*30 (diameter 40) = 1975
  check(config.calculatedPrice === 1975, 'server total is €1975 for the reference configuration', `got ${config.calculatedPrice} breakdown=${JSON.stringify(config.priceBreakdown)}`);
  check(Boolean(config.editToken), 'guest receives an editToken');
  check(created.json.materialId === halo.json.options[0].values[0].materialId, 'material_id is derived and persisted');

  const badDimension = await api(`/configurations/${config.id}`, {
    method: 'PATCH',
    cookie: '',
    headers: { 'x-config-token': config.editToken },
    body: { dimensions: { height: 240, diameter: 40 } },
  });
  check(badDimension.status === 400, 'out-of-range dimension is rejected (400)');

  const patched = await api(`/configurations/${config.id}`, {
    method: 'PATCH',
    headers: { 'x-config-token': config.editToken },
    body: { dimensions: { height: 170, diameter: 40 }, name: 'Smoke test — revised' },
  });
  check(patched.status === 200 && patched.json?.calculatedPrice === 1930, 'PATCH recalculates price to €1930 (height 170)', `status=${patched.status} price=${patched.json?.calculatedPrice}`);

  const calculated = await api(`/configurations/${config.id}/calculate`, { method: 'POST', body: {} });
  check(calculated.status === 200, 'POST /configurations/:id/calculate returns 200');
  check(calculated.json?.calculatedPrice === 1930, 'authoritative calculate agrees (€1930)', `status=${calculated.status} price=${calculated.json?.calculatedPrice}`);
  check(calculated.json?.configurationVersion > patched.json?.configurationVersion, 'configuration_version increments on calculate');
  const shared = await api(`/configurations/${config.id}`);
  check(shared.status === 200 && shared.json?.id === config.id, 'GET /configurations/:id returns the shared configuration without an edit token');
  check(shared.json?.editToken === undefined, 'public GET does not leak the guest edit token');

  console.log('\n[3] Cart + checkout (guest)');
  const added = await api('/cart/items', {
    method: 'POST',
    headers: { 'x-config-token': config.editToken },
    body: { configurationId: config.id, quantity: 1 },
  });
  check(added.status === 201 || added.status === 200, 'POST /cart/items adds configured product', `status=${added.status} ${JSON.stringify(added.json)}`);
  const cartCookie = added.cookiePair.join('; ');
  check(added.json?.items?.[0]?.unitPrice === 1930, 'cart line uses the authoritative configured price', `got ${added.json?.items?.[0]?.unitPrice}`);
  check(added.json?.items?.[0]?.configurationSummary?.length > 0, 'cart line includes a configuration summary');

  const idempotencyKey = `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const emptyCheckout = await api('/checkout', { method: 'POST', cookie: cartCookie, body: { email: 'smoke@example.com', shippingAddress: address, idempotencyKey } });
  check(emptyCheckout.status === 201 || emptyCheckout.status === 200, 'POST /checkout opens a demo checkout', `status=${emptyCheckout.status} ${JSON.stringify(emptyCheckout.json)}`);
  const order1 = emptyCheckout.json;
  check(order1.demo === true, 'checkout runs in demo mode without Stripe keys');
  check(order1.total === 1930, 'total = €1930 with complimentary white-glove shipping over €1500', `got ${order1.total}`);
  check(Boolean(order1.orderToken), 'guest checkout returns a private order token');

  const duplicate = await api('/checkout', { method: 'POST', cookie: cartCookie, body: { email: 'smoke@example.com', shippingAddress: address, idempotencyKey } });
  check(duplicate.json?.orderId === order1.orderId, 'same Idempotency-Key returns the same order (no duplicate)', `first=${order1.orderId} second=${duplicate.json?.orderId}`);

  const paid = await api('/checkout/demo-confirm', { method: 'POST', body: { orderId: order1.orderId, token: order1.orderToken } });
  check(paid.status === 201 || paid.status === 200, 'demo payment confirmation succeeds', `status=${paid.status} ${JSON.stringify(paid.json)}`);
  const confirmedAgain = await api('/checkout/demo-confirm', { method: 'POST', body: { orderId: order1.orderId, token: order1.orderToken } });
  check(confirmedAgain.json?.alreadyProcessed === true, 'repeat confirmation is idempotent');

  const placedOrder = await api(`/orders/${order1.orderId}`, { headers: { 'x-order-token': order1.orderToken } });
  check(placedOrder.status === 200 && placedOrder.json?.status === 'PAID', 'order is PAID after confirmation', `status=${placedOrder.json?.status}`);
  const denied = await api(`/orders/${order1.orderId}`);
  check(denied.status === 403, 'order cannot be read without its token', `status=${denied.status}`);

  console.log('\n[4] Signed-in customer');
  const customerCookie = await login('client@atelierzero.studio', 'Client123!');
  const me = await api('/auth/me', { cookie: customerCookie });
  check(me.status === 200 && me.json?.role === 'CUSTOMER', 'customer login + /auth/me works');
  const myOrders = await api('/orders', { cookie: customerCookie });
  check(myOrders.status === 200 && myOrders.json.length >= 2, 'customer sees seeded order history');
  const myConfigs = await api('/configurations', { cookie: customerCookie });
  check(myConfigs.status === 200 && myConfigs.json.length >= 2, 'customer sees saved 3D configurations');
  const wishlist = await api('/wishlist', { cookie: customerCookie });
  check(wishlist.status === 200 && wishlist.json?.items?.length >= 2, 'customer wishlist is populated');
  const forbiddenAdmin = await api('/admin/stats', { cookie: customerCookie });
  check(forbiddenAdmin.status === 403, 'customer is blocked from /admin (403)');

  console.log('\n[5] Admin — role guard, analytics, refunds');
  const adminCookie = await login('admin@atelierzero.studio', 'Admin123!');
  const stats = await api('/admin/stats', { cookie: adminCookie });
  check(stats.status === 200 && stats.json?.revenue >= 4400, 'GET /admin/stats returns revenue analytics', `revenue=${stats.json?.revenue}`);
  check(stats.json?.topProducts?.length >= 1, 'best-selling products are computed');
  const adminProducts = await api('/admin/products', { cookie: adminCookie });
  check(adminProducts.status === 200 && adminProducts.json.length >= 7, 'GET /admin/products lists the catalogue');

  const refund = await api(`/admin/orders/${order1.orderId}/refund`, { method: 'POST', cookie: adminCookie, body: { reason: 'Smoke test refund' } });
  check(refund.status === 201 || refund.status === 200, 'admin full refund succeeds', `status=${refund.status} ${JSON.stringify(refund.json)}`);
  check(refund.json?.order?.status === 'REFUNDED', 'order status becomes REFUNDED');
  check(refund.json?.refund?.amount === 1930, 'refund amount equals the captured total');
  const refundAgain = await api(`/admin/orders/${order1.orderId}/refund`, { method: 'POST', cookie: adminCookie, body: {} });
  check(refundAgain.status === 400, 'second refund on a fully refunded order is rejected (400)', `status=${refundAgain.status}`);

  console.log('\n[6] B2B partner portal');
  const b2bCookie = await login('studio@northlight.archi', 'Studio123!');
  const account = await api('/b2b/account', { cookie: b2bCookie });
  check(account.status === 200 && account.json?.approvalStatus === 'APPROVED', 'approved partner account is returned');
  check(account.json?.discountRate === 0.15, 'partner discount is 15%');
  const projects = await api('/b2b/projects', { cookie: b2bCookie });
  check(projects.status === 200 && projects.json.length >= 1, 'partner projects are listed');
  const quotes = await api('/b2b/quotes', { cookie: b2bCookie });
  check(quotes.status === 200 && quotes.json.length >= 1, 'partner quotations are listed');
  const quote = quotes.json[0];
  check(quote.subtotal === 6678 && quote.total === 5676.3, 'quote uses list subtotal €6678 and partner total €5676.30', `subtotal=${quote.subtotal} total=${quote.total}`);
  const pdf = await api(`/b2b/quotes/${quote.id}/pdf`, { cookie: b2bCookie, raw: true });
  const signature = pdf.buffer ? Buffer.from(pdf.buffer.slice(0, 5)).toString('ascii') : '';
  check(pdf.status === 200 && pdf.headers.get('content-type')?.includes('application/pdf'), 'GET /b2b/quotes/:id/pdf returns a PDF');
  check(signature === '%PDF-', 'PDF has a valid %PDF header', `got "${signature}"`);
  const b2bAdmin = await api('/admin/stats', { cookie: b2bCookie });
  check(b2bAdmin.status === 403, 'B2B partner is blocked from /admin (403)');
  const customerB2b = await api('/b2b/projects', { cookie: customerCookie });
  check(customerB2b.status === 403, 'customer is blocked from /b2b/projects (403)');
  const createQuote = await api('/b2b/quotes', { method: 'POST', cookie: b2bCookie, body: { projectId: projects.json[0].id, title: 'Smoke test quotation' } });
  check(createQuote.status === 201 || createQuote.status === 200, 'POST /b2b/quotes creates a re-priced quotation', `status=${createQuote.status} ${JSON.stringify(createQuote.json)}`);

  console.log('\n[7] Webhook hardening + security guards');
  const unsigned = await api('/webhooks/stripe', { method: 'POST', body: { id: 'evt_fake', type: 'checkout.session.completed' } });
  check(unsigned.status === 400, 'unsigned Stripe webhook is rejected (400)', `status=${unsigned.status}`);
  const adminAsCustomer = await api('/admin/inventory/' + halo.json.variants[0].id, { method: 'PATCH', cookie: customerCookie, body: { quantity: 1 } });
  check(adminAsCustomer.status === 403, 'non-admin cannot update inventory (403)');

  console.log(`\n${failures === 0 ? '✓ SMOKE PASSED' : '✗ SMOKE FAILED'}: ${checks - failures}/${checks} checks passed.`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error('\nSmoke test crashed:', error);
  process.exitCode = 1;
});
