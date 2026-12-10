const base = require('@playwright/test');

// Blocks ad scripts that routinely overlay and intercept clicks on this site.
const test = base.test.extend({
  page: async ({ page }, use) => {
    await page.route(/(googlesyndication|doubleclick|googleadservices|adservice|adsbygoogle|pagead)/, (r) => r.abort());
    await use(page);
  },
});

module.exports = { test, expect: base.expect };
