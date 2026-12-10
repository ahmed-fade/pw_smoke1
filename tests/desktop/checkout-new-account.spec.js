const { test } = require('../../utils/fixtures');
const { readCsv, groupBy } = require('../../utils/csv');
const { newUser, deleteUserViaApi } = require('../../utils/helpers');
const flow = require('../../utils/checkoutFlow');

const scenarios = groupBy(readCsv('data/cart-items.csv'), 'scenario');
const T = ['@smoke', '@checkout'];

test.describe('Checkout - new account created during checkout', () => {
  // Scenario C = single product, Scenario D = multiple products / quantities
  for (const [label, key] of [['C', 'single'], ['D', 'multi']]) {
    test(`Scenario ${label}: ${key} -> gate -> sign up -> checkout -> order`, { tag: T }, async ({ page }) => {
      const user = newUser();
      try {
        await flow.fullJourney(page, scenarios[key], user, { mode: 'signup' });
      } finally {
        await deleteUserViaApi(user); // clean up the account the test created
      }
    });
  }
});
