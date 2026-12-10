const { test, expect } = require('../../utils/fixtures');
const { readCsv, resolveTokens } = require('../../utils/csv');
const { newUser, createUserViaApi, deleteUserViaApi, login } = require('../../utils/helpers');

const user = newUser();
const vars = {
  TEST_EMAIL: user.email,
  TEST_PASSWORD: user.password,
  TEST_PASSWORD_UPPER: user.password.toUpperCase(),
};

// Rows are read at load time: add a line to data/login-credentials.csv and a new test appears.
const rows = readCsv('data/login-credentials.csv').map((r) => resolveTokens(r, vars));

test.describe('Login (data-driven from CSV)', () => {
  test.beforeAll(() => createUserViaApi(user));
  test.afterAll(() => deleteUserViaApi(user));

  for (const row of rows) {
    test(`${row['Test Case']}`, { tag: ['@smoke', '@login'] }, async ({ page }) => {
      await login(page, row.Email, row.Password);
      const loggedIn = page.getByText(/Logged in as/);

      switch (row.Expected) {
        case 'success':
          await expect(loggedIn).toContainText(user.name);
          await expect(page.getByRole('link', { name: /Logout/ })).toBeVisible();
          break;
        case 'error':
          await expect(page.locator('.login-form p')).toContainText(row.Message);
          await expect(loggedIn).toHaveCount(0);
          break;
        case 'blocked': // client-side HTML5 validation stops the submit
          await expect(page).toHaveURL(/\/login/);
          await expect(loggedIn).toHaveCount(0);
          break;
        default:
          throw new Error(`Unknown Expected value "${row.Expected}" in CSV`);
      }
    });
  }
});
