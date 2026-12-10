const { test, expect } = require('../../utils/fixtures');
const { readCsv, groupBy } = require('../../utils/csv');
const { newUser, createUserViaApi, deleteUserViaApi, login} = require('../../utils/helpers');
const flow = require('../../utils/checkoutFlow');

const scenarios = groupBy(readCsv('data/cart-items.csv'), 'scenario');
const T = ['@smoke', '@checkout'];
const user = newUser();

test.describe('Checkout - registered account', () => {
  test.beforeAll(() => createUserViaApi(user));
  test.afterAll(() => deleteUserViaApi(user));

  // Scenario A = single product, Scenario B = multiple products / quantities
  for (const [label, key] of [['A', 'single'], ['B', 'multi']]) {
    test(`Scenario ${label}: ${key} -> gate -> login -> checkout -> order`, { tag: T }, async ({ page }) => {
      await flow.fullJourney(page, scenarios[key], user, { mode: 'login' });
    });
  }

  test.describe('negative / edge cases', () => {
    test.beforeEach(async ({ page }) => {
      await login(page, user.email, user.password);
      await expect(page.getByText(`Logged in as ${user.name}`)).toBeVisible();
    });

    test('empty cart shows empty state and blocks checkout', { tag: T }, async ({ page }) => {
      await page.goto('/view_cart');
      await expect(page.locator('#empty_cart')).toBeVisible();
      await expect(page.locator('.check_out', { hasText: 'Proceed To Checkout' })).toHaveCount(0);

      await page.goto('/checkout'); // direct URL access with nothing in the cart
      await expect(page.locator('#cart_info tbody tr[id^="product-"]')).toHaveCount(0);
    });

    test('blank order comment is optional', { tag: T }, async ({ page }) => {
      const items = scenarios.single;
      const total = await flow.fillCart(page, items);
      await flow.proceedLoggedIn(page);
      await flow.assertCheckoutPage(page, items, user, total);
      await flow.goToPayment(page, ''); // no comment
      await flow.fillPayment(page);
      await flow.payAndVerifyConfirmation(page);
    });

    test('payment with missing card fields is rejected', { tag: T }, async ({ page }) => {
      await flow.fillCart(page, scenarios.single);
      await flow.proceedLoggedIn(page);
      await flow.goToPayment(page, 'missing card fields');
      await flow.fillPayment(page, { number: '', cvc: '', month: '', year: '' }); // name only
      await page.locator('[data-qa="pay-button"]').click();

      await expect(page).toHaveURL(/\/payment(?!_done)/);
      await expect(page.locator('[data-qa="order-placed"]')).toHaveCount(0);
      expect(await page.locator('form input:invalid').count()).toBeGreaterThan(0);
    });
  });
});
