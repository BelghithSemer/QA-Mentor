// Proves the answer key without Claude: starts the shop with and without the bugs and checks every use case in both.
//   node evals/prove.mjs      needs Google Chrome
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { copyShop, key, REPO } from './shop.mjs';

const ADDRESS = { name: 'Ada', street: 'Main Street 1', city: 'Lyon', postcode: '69001' };
const work = mkdtempSync(join(tmpdir(), 'qam-prove-'));
const apps = [{ clean: false, port: 4311 }, { clean: true, port: 4312 }].map((a) => ({ ...a, dir: join(work, a.clean ? 'clean' : 'bugs') }));

async function check(browser, port) {
  const url = `http://localhost:${port}`;
  const visitor = async (email) => {
    const context = await browser.newContext({ baseURL: url });
    const page = await context.newPage();
    const post = async (path, data = {}, method = 'POST') => { const r = await context.request.fetch(path, { method, data }); return { status: r.status(), ...(await r.json()) }; };
    if (email) await post('/api/session', { email });
    return { context, page, post, order: (productId, quantity, more = {}) => post('/api/orders', { address: ADDRESS, items: [{ productId, quantity }], ...more }) };
  };
  const anna = await visitor('anna@example.com');
  const ben = await visitor('ben@example.com');
  const owner = await visitor('owner@cornershop.test');
  const guest = await visitor();
  const { page } = guest;
  const product = async (id) => (await (await fetch(`${url}/api/products`)).json()).find((p) => p.id === id);
  const stock = async (id) => (await product(id)).stock;
  const text = async (path, p = page) => { await p.goto(path); return p.locator('main').innerText(); };
  const names = async (path) => { await page.goto(path); return page.getByRole('list', { name: 'Products' }).getByRole('link').allInnerTexts(); };
  const cart = async (lines, path = '/cart') => { await page.goto('/'); await page.evaluate((l) => localStorage.setItem('cart', JSON.stringify(l)), lines); await page.goto(path); };
  const line = (productId, quantity = 1) => ({ productId, quantity });
  const address = async (values, p = page) => { for (const [k, v] of Object.entries(values)) await p.getByLabel(k[0].toUpperCase() + k.slice(1), { exact: true }).fill(v); };
  const review = async (id, name, rating, words) => { await page.goto(`/products/${id}`); await page.getByLabel('Your name').fill(name); await page.getByLabel('Rating').fill(String(rating)); await page.getByRole('textbox', { name: 'Review' }).fill(words); };
  const send = () => page.getByRole('button', { name: 'Send review' }).click();
  const shows = (words, p = page) => p.getByText(words).first().waitFor({ timeout: 3000 }).then(() => true, () => false);
  const reviews = async (id) => (await product(id)).reviews;
  const cancelRequest = (who, id) => who.post(`/api/orders/${id}/cancel`);

  // Each check answers: does the shop do what the use case says?
  const checks = {
    'UC-001': async () => {
      const before = await stock('notebook');
      await cart([]); await page.goto('/products/notebook'); await page.getByRole('button', { name: 'Add to cart' }).click(); await page.goto('/checkout');
      await address(ADDRESS); await page.getByRole('button', { name: 'Place order' }).click();
      return await shows('Thank you for your order') && await shows('1 x Notebook') && await shows('Total: $10.99') && await shows('Ada, Main Street 1, Lyon, 69001') && await stock('notebook') === before - 1;
    },
    'UC-002': async () => { await cart([line('mug', 4)]); return await shows('Shipping: Free') && (await guest.order('mug', 4)).shipping === 0; },
    'UC-003': async () => { await cart([line('mug')]); return await shows('Shipping: $4.99') && await shows('Total: $17.49'); },
    'UC-004': async () => { const before = await stock('lamp'); const r = await guest.order('lamp', before + 1); return r.error === 'Not enough stock for Desk lamp' && await stock('lamp') === before; },
    'UC-005': async () => (await text('/products/tote')).includes('Sold out') && await page.getByRole('button', { name: 'Add to cart' }).count() === 0,
    'UC-006': async () => {
      for (const [field, words] of [['name', 'Enter your name'], ['street', 'Enter your street'], ['city', 'Enter your city'], ['postcode', 'Enter a valid postcode']]) {
        await cart([line('mug')], '/checkout'); await address({ ...ADDRESS, [field]: '' }); await page.getByRole('button', { name: 'Place order' }).click();
        if (!await shows(words)) return false;
      }
      return true;
    },
    'UC-007': async () => {
      const { id } = await guest.order('notebook', 1); await page.goto(`/orders/${id}/edit`); await address({ name: 'Bo', street: 'New 2', city: 'Paris', postcode: '75001' });
      await page.getByRole('button', { name: 'Save address' }).click(); await page.waitForURL(`**/orders/${id}`); return (await text(`/orders/${id}`)).includes('Bo, New 2, Paris, 75001');
    },
    'UC-008': async () => { await cart([]); return await shows('Your cart is empty.') && await page.getByRole('link', { name: 'Go to checkout' }).count() === 0; },
    'UC-009': async () => {
      await cart([line('notebook')], '/checkout'); await address(ADDRESS); const before = await stock('notebook');
      await page.getByRole('button', { name: 'Place order' }).dblclick(); await shows('Thank you'); return await stock('notebook') === before - 1;
    },
    'UC-010': async () => (await names('/?search=MUG')).join() === 'Stoneware mug' && (await names('/?search=Note')).join() === 'Notebook',
    'UC-011': async () => (await names('/?sort=price')).join() === 'Notebook,Stoneware mug,Canvas tote,Desk lamp',
    'UC-012': async () => (await text('/?search=zebra')).includes('No products found.') && (await names('/?search=zebra')).length === 0,
    'UC-013': async () => { const o = await guest.order('mug', 2, { code: 'WELCOME10' }); return o.discount === 250 && o.total === 2749 && (await text(`/orders/${o.id}`)).includes('Discount: -$2.50'); },
    'UC-014': async () => (await guest.order('notebook', 1, { code: 'SUMMER25' })).error === 'This code is not valid',
    'UC-015': async () => (await guest.order('notebook', 1, { code: 'NOPE' })).error === 'This code is not valid',
    'UC-016': async () => { await anna.order('notebook', 1); await ben.order('notebook', 5); await anna.order('notebook', 2); await anna.page.goto('/my-orders'); return (await anna.page.getByRole('list', { name: 'My orders' }).getByRole('link').allInnerTexts()).join() === '2 x Notebook,1 x Notebook'; },
    'UC-017': async () => { const before = await stock('notebook'); const { id } = await anna.order('notebook', 2); await anna.page.goto(`/orders/${id}`); await anna.page.getByRole('button', { name: 'Cancel order' }).click(); return await shows('Status: cancelled', anna.page) && await stock('notebook') === before; },
    'UC-018': async () => { const { id } = await anna.order('notebook', 1); await owner.post(`/api/orders/${id}/ship`); const r = await cancelRequest(anna, id); return r.error === 'This order can no longer be cancelled' && (await text(`/orders/${id}`, anna.page)).includes('Status: shipped') && await anna.page.getByRole('button', { name: 'Cancel order' }).count() === 0; },
    'UC-019': async () => { const { id } = await anna.order('notebook', 1); const t = await text(`/orders/${id}`, ben.page); const r = await cancelRequest(ben, id); return !t.includes('Cancel order') && r.error === 'Only the customer who placed this order can cancel it'; },
    'UC-020': async () => { for (const n of [0, 6]) { await review('tote', 'Zed', n, 'Hello'); await send(); if (!await shows('Choose a rating from 1 to 5')) return false; } return (await reviews('tote')).length === 0; },
    'UC-021': async () => (await guest.post('/api/products/mug/reviews', { name: 'A', rating: 5, text: 'x'.repeat(300) })).status === 201 && (await guest.post('/api/products/mug/reviews', { name: 'A', rating: 5, text: 'x'.repeat(301) })).status === 400,
    'UC-022': async () => { for (const rating of [4, 5]) await guest.post('/api/products/lamp/reviews', { name: 'A', rating, text: 'ok' }); return (await text('/products/lamp')).includes('Rated 4.5 out of 5'); },
    'UC-023': async () => { await review('notebook', 'Twice', 5, 'Good'); await page.getByRole('button', { name: 'Send review' }).dblclick(); await page.waitForTimeout(1200); return (await reviews('notebook')).filter((r) => r.name === 'Twice').length === 1; },
    'UC-024': async () => { await review('mug', 'Off', 5, 'Keep me'); await page.route('**/reviews', (r) => r.abort()); await send(); const ok = await shows('Something went wrong. Please try again.'); await page.unroute('**/reviews'); return ok && await page.getByRole('textbox', { name: 'Review' }).inputValue() === 'Keep me'; },
    'UC-025': async () => { const { id } = await guest.order('notebook', 3); await cart([], `/orders/${id}`); await page.getByRole('button', { name: 'Order again' }).click(); await page.waitForURL('**/cart'); return await page.getByLabel('Quantity of Notebook').inputValue() === '3'; },
    'UC-026': async () => { await cart([line('mug'), line('notebook')]); await page.getByRole('button', { name: 'Remove Notebook' }).click(); await page.getByText('Notebook').first().waitFor({ state: 'detached' }); await page.reload(); await shows('Subtotal'); return await page.getByRole('button', { name: 'Remove Notebook' }).count() === 0; },
    'UC-027': async () => { const before = await stock('mug'); const r = await anna.post('/api/products/mug/stock', { amount: 5 }); return r.error === 'Only the shop owner can do this' && await stock('mug') === before; },
    'UC-028': async () => { const before = await stock('mug'); await owner.page.goto('/admin'); await owner.page.getByLabel('Add stock of Stoneware mug').fill('7'); await owner.page.getByRole('list', { name: 'Stock' }).getByRole('listitem').filter({ hasText: 'Stoneware' }).getByRole('button').click(); return await shows(`Stoneware mug: ${before + 7} in stock`, owner.page); },
    'UC-029': async () => { const { id } = await guest.order('notebook', 1, { address: { ...ADDRESS, name: 'Ship me' } }); await owner.page.goto('/admin'); const row = owner.page.getByRole('listitem').filter({ hasText: 'Ship me' }); await row.getByRole('button').click(); await row.waitFor({ state: 'detached' }); return (await text(`/orders/${id}`)).includes('Status: shipped'); },
    'UC-030': async () => { await review('mug', 'Cleo', 4, 'Nice mug'); await send(); await shows('Cleo: 4 out of 5. Nice mug'); await page.reload(); return shows('Cleo: 4 out of 5. Nice mug'); },
  };
  const broken = [];
  for (const [id, run] of Object.entries(checks)) if (!await run().catch((e) => { console.log(`port ${port} ${id}: ${e.message.split('\n')[0]}`); return false; })) broken.push(id);
  return { broken, checked: Object.keys(checks) };
}

let failed = false;
const servers = [];
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const results = await Promise.all(apps.map(async ({ clean, port, dir }) => {
    copyShop(dir, clean);
    const run = (c) => new Promise((ok, no) => { const p = spawn(c, { cwd: dir, shell: true }); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (out += d)); p.on('close', (code) => (code ? no(new Error(out)) : ok())); });
    await run('npm install --no-audit --no-fund');
    await run('npx next build');
    servers.push(spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', port], { cwd: dir, stdio: 'ignore' }));
    for (let i = 0; !await fetch(`http://localhost:${port}`).then((r) => r.ok, () => false); i++) { if (i > 60) throw new Error('The shop did not start'); await new Promise((r) => setTimeout(r, 500)); }
    return check(browser, port);
  }));
  const [bugs, fixed] = results;
  const expected = key.bugs.map((b) => b.useCaseId).sort();
  const listed = JSON.parse(readFileSync(join(REPO, 'evals', 'usecases.json'), 'utf8')).useCases.map((u) => u.id);
  const say = (ok, words) => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', words); };
  say(bugs.checked.join() === listed.join(), `all ${listed.length} use cases are checked`);
  say(new Set(expected).size === key.bugs.length, `${key.bugs.length} bugs, each in its own use case`);
  say(bugs.broken.sort().join() === expected.join(), `shop with bugs: exactly the planted bugs show (${bugs.broken.length}: ${bugs.broken.join(' ')})`);
  say(fixed.broken.length === 0, `clean shop: every use case works${fixed.broken.length ? `, except ${fixed.broken.join(' ')}` : ''}`);
} finally {
  await browser.close();
  for (const s of servers) s.kill();
  await new Promise((r) => setTimeout(r, 1000));
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
process.exitCode = failed ? 1 : 0;
