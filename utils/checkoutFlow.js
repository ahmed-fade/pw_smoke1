const { expect } = require('@playwright/test');
const { addFromDetail, openCart, assertCartTable, signupViaUi, money } = require('./helpers');

const proceed = (page) => page.locator('.check_out', { hasText: 'Proceed To Checkout' }).click();

async function fillCart(page, items) {
  for (const it of items) await addFromDetail(page, it.product_id, Number(it.quantity));
  await openCart(page, items.length);
  return assertCartTable(page, items); // returns summed total
}

/** Logged-out user: checkout is gated -> modal -> login/signup -> cart preserved -> checkout. */
async function gateThenAuthenticate(page, items, mode, user) {
  await proceed(page);
  await expect(page.locator('#checkoutModal')).toBeVisible();
  await page.locator('#checkoutModal a[href="/login"]').click();
  await expect(page).toHaveURL(/\/login/);
  if (mode === 'login') {
    await page.locator('[data-qa="login-email"]').fill(user.email);
    await page.locator('[data-qa="login-password"]').fill(user.password);
    await page.locator('[data-qa="login-button"]').click();
    await expect(page.getByText(`Logged in as ${user.name}`)).toBeVisible();
  } else {
    await signupViaUi(page, user);
  }
  // The site lands on the home page after auth (it does not deep-link back), so return to
  // the cart, confirm it survived authentication, then continue to checkout.
  await openCart(page, items.length);
  await assertCartTable(page, items);
  await proceed(page);
  await expect(page).toHaveURL(/\/checkout/);
}

/** Already logged in: straight to checkout. */
async function proceedLoggedIn(page) {
  await proceed(page);
  await expect(page).toHaveURL(/\/checkout/);
}

async function assertCheckoutPage(page, items, user, expectedTotal) {
  for (const box of ['#address_delivery', '#address_invoice']) {
    const text = page.locator(box);
    for (const part of [user.firstName, user.lastName, user.company, user.address, user.address2,
      user.city, user.state, user.zipcode, user.country, user.mobile]) {
      await expect(text).toContainText(part);
    }
  }
  await assertCartTable(page, items, '#cart_info');
  const total = money(await page.locator('#cart_info tbody tr').last().locator('.cart_total_price').innerText());
  expect(total).toBe(expectedTotal);
}

async function goToPayment(page, comment) {
  if (comment) await page.locator('textarea[name="message"]').fill(comment);
  await page.locator('a.check_out', { hasText: 'Place Order' }).click();
  await expect(page).toHaveURL(/\/payment/);
}

async function fillPayment(page, overrides = {}) {
  const card = { name: 'Pat Wright', number: '4111111111111111', cvc: '123', month: '12', year: '2030', ...overrides };
  const set = (qa, v) => (v === '' ? Promise.resolve() : page.locator(`[data-qa="${qa}"]`).fill(v));
  await set('name-on-card', card.name);
  await set('card-number', card.number);
  await set('cvc', card.cvc);
  await set('expiry-month', card.month);
  await set('expiry-year', card.year);
}

async function payAndVerifyConfirmation(page) {
  await page.locator('[data-qa="pay-button"]').click();
  await expect(page.locator('[data-qa="order-placed"]')).toContainText(/Order Placed!/i);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download Invoice' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/invoice/i);

  await page.locator('[data-qa="continue-button"]').click();
  await expect(page).toHaveURL(/automationexercise\.com\/?$/);

  await page.goto('/view_cart'); // cart cleared after the order
  await expect(page.locator('#empty_cart')).toBeVisible();
}

/** Full happy path from an empty cart to a cleared cart. */
async function fullJourney(page, items, user, { mode, comment = 'Please leave at the front desk.' }) {
  const cartTotal = await fillCart(page, items);
  await gateThenAuthenticate(page, items, mode, user);
  await assertCheckoutPage(page, items, user, cartTotal);
  await goToPayment(page, comment);
  await fillPayment(page);
  await payAndVerifyConfirmation(page);
}

module.exports = {
  fillCart, gateThenAuthenticate, proceedLoggedIn, assertCheckoutPage,
  goToPayment, fillPayment, payAndVerifyConfirmation, fullJourney,
};
