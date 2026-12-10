const { request, expect } = require('@playwright/test');

const BASE_URL = process.env.BASE_URL || 'https://automationexercise.com';
const money = (s) => Number(String(s).replace(/[^\d]/g, ''));

function newUser() {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return {
    name: 'PW Smoke', email: `pw.smoke.${id}@example.com`, password: 'Test@12345',
    firstName: 'Pat', lastName: 'Wright', company: 'Acme Inc', address: '12 Test Street',
    address2: 'Suite 4', country: 'Canada', state: 'Ontario', city: 'Toronto',
    zipcode: 'M5V2T6', mobile: '4165550123',
  };
}

// ---------- API helpers (fast setup / teardown of accounts) ----------
async function createUserViaApi(u) {
  const ctx = await request.newContext({ baseURL: BASE_URL });
  const res = await ctx.post('/api/createAccount', {
    form: {
      name: u.name, email: u.email, password: u.password, title: 'Mr', birth_date: '1',
      birth_month: 'January', birth_year: '1990', firstname: u.firstName, lastname: u.lastName,
      company: u.company, address1: u.address, address2: u.address2, country: u.country,
      zipcode: u.zipcode, state: u.state, city: u.city, mobile_number: u.mobile,
    },
  });
  const body = JSON.parse(await res.text());
  await ctx.dispose();
  expect(body.responseCode, `createAccount: ${body.message}`).toBe(201);
}

async function deleteUserViaApi(u) {
  const ctx = await request.newContext({ baseURL: BASE_URL });
  await ctx.delete('/api/deleteAccount', { form: { email: u.email, password: u.password } });
  await ctx.dispose();
}

// ---------- Auth ----------
async function login(page, email, password) {
  await page.goto('/login');
  await page.locator('[data-qa="login-email"]').fill(email);
  await page.locator('[data-qa="login-password"]').fill(password);
  await page.locator('[data-qa="login-button"]').click();
}

async function signupViaUi(page, u) {
  await page.locator('[data-qa="signup-name"]').fill(u.name);
  await page.locator('[data-qa="signup-email"]').fill(u.email);
  await page.locator('[data-qa="signup-button"]').click();
  await page.locator('[data-qa="password"]').fill(u.password);
  await page.locator('[data-qa="days"]').selectOption('1');
  await page.locator('[data-qa="months"]').selectOption('January');
  await page.locator('[data-qa="years"]').selectOption('1990');
  await page.locator('[data-qa="first_name"]').fill(u.firstName);
  await page.locator('[data-qa="last_name"]').fill(u.lastName);
  await page.locator('[data-qa="company"]').fill(u.company);
  await page.locator('[data-qa="address"]').fill(u.address);
  await page.locator('[data-qa="address2"]').fill(u.address2);
  await page.locator('[data-qa="country"]').selectOption(u.country);
  await page.locator('[data-qa="state"]').fill(u.state);
  await page.locator('[data-qa="city"]').fill(u.city);
  await page.locator('[data-qa="zipcode"]').fill(u.zipcode);
  await page.locator('[data-qa="mobile_number"]').fill(u.mobile);
  await page.locator('[data-qa="create-account"]').click();
  await expect(page.locator('[data-qa="account-created"]')).toBeVisible();
  await page.locator('[data-qa="continue-button"]').click();
}

// ---------- Cart ----------
const modal = (page) => page.locator('#cartModal');

async function addFromListing(page, id) {
  await page.goto('/products');
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/add_to_cart/')),
    page.locator(`.productinfo a.add-to-cart[data-product-id="${id}"]`).first().click(),
  ]);
  expect(resp.ok()).toBeTruthy();
  await expect(modal(page)).toBeVisible();
  await expect(modal(page).locator('.modal-title')).toHaveText(/Added!/);
}

async function addFromDetail(page, id, qty = 1) {
  await page.goto(`/product_details/${id}`);
  await page.locator('#quantity').fill(String(qty));
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/add_to_cart/')),
    page.locator('button.cart').click(),
  ]);
  expect(resp.ok()).toBeTruthy();
  await expect(modal(page)).toBeVisible();
  await modal(page).locator('button.close-modal').click();
  await expect(modal(page)).toBeHidden();
}

/** Read product rows from the cart page (#cart_info_table) or checkout review (#cart_info). */
async function readCartRows(page, table = '#cart_info_table') {
  const rows = page.locator(`${table} tbody tr[id^="product-"]`);
  const out = [];
  for (let i = 0; i < (await rows.count()); i++) {
    const r = rows.nth(i);
    out.push({
      id: (await r.getAttribute('id')).replace('product-', ''),
      name: (await r.locator('.cart_description h4 a').innerText()).trim(),
      price: money(await r.locator('.cart_price p').innerText()),
      qty: Number((await r.locator('.cart_quantity').innerText()).trim()),
      total: money(await r.locator('.cart_total_price').innerText()),
    });
  }
  return out;
}

/** Open the cart page; reload and retry if the site is slow to show the added rows. */
async function openCart(page, expectedRows) {
  await expect(async () => {
    await page.goto('/view_cart');
    await expect(page.locator('#cart_info_table tbody tr[id^="product-"]'))
      .toHaveCount(expectedRows, { timeout: 3000 });
  }).toPass({ timeout: 25000 });
}

const expectedLines = (items) =>
  items.map((i) => ({
    id: String(i.product_id), name: i.name, price: Number(i.price),
    qty: Number(i.quantity), total: Number(i.price) * Number(i.quantity),
  }));
const byId = (a, b) => Number(a.id) - Number(b.id);

/** Assert every cart line (name, unit price, qty, line total) and return the summed total. */
async function assertCartTable(page, items, table = '#cart_info_table') {
  await expect(page.locator(`${table} tbody tr[id^="product-"]`)).toHaveCount(items.length);
  const actual = (await readCartRows(page, table)).sort(byId);
  expect(actual).toEqual(expectedLines(items).sort(byId));
  return actual.reduce((s, r) => s + r.total, 0);
}

module.exports = {
  BASE_URL, money, newUser, createUserViaApi, deleteUserViaApi, login, signupViaUi,
  addFromListing, addFromDetail, openCart, readCartRows, assertCartTable, expectedLines,
};
