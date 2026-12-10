const { test, expect } = require('../../utils/fixtures');
const { readCsv, groupBy } = require('../../utils/csv');
const {
  money, addFromListing, addFromDetail, openCart, readCartRows, assertCartTable,
} = require('../../utils/helpers');

const scenarios = groupBy(readCsv('data/cart-items.csv'), 'scenario');
const T = ['@smoke', '@cart'];

test.describe('Cart', () => {
  test('add a single product from the listing page', { tag: T }, async ({ page }) => {
    await page.goto('/products');
    const card = page.locator('.product-image-wrapper')
      .filter({ has: page.locator('a.add-to-cart[data-product-id="1"]') }).first();
    const name = (await card.locator('.productinfo p').innerText()).trim();
    const price = money(await card.locator('.productinfo h2').innerText());

    await addFromListing(page, 1); // asserts the "Added!" modal
    await page.locator('#cartModal a[href="/view_cart"]').click();

    const rows = await readCartRows(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name, price, qty: 1, total: price });
  });

  // One test per scenario in cart-items.csv: lines + quantity + per-line price + summed total.
  for (const [scenario, items] of Object.entries(scenarios)) {
    test(`add "${scenario}" items with quantities and verify totals`, { tag: T }, async ({ page }) => {
      for (const it of items) await addFromDetail(page, it.product_id, Number(it.quantity));
      await openCart(page, items.length);
      const total = await assertCartTable(page, items);
      const expected = items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0);
      expect(total).toBe(expected);
    });
  }

  test('quantity set on product detail page is reflected in cart', { tag: T }, async ({ page }) => {
    await addFromDetail(page, 2, 4);
    await openCart(page, 1);
    const [row] = await readCartRows(page);
    expect(row.qty).toBe(4);
    expect(row.total).toBe(row.price * 4);
  });

  test('remove one item and total recalculates', { tag: T }, async ({ page }) => {
    const items = scenarios.multi;
    for (const it of items) await addFromDetail(page, it.product_id, Number(it.quantity));
    await openCart(page, items.length);
    await assertCartTable(page, items);

    const removed = items[1];
    await page.locator(`#product-${removed.product_id} a.cart_quantity_delete`).click();
    await expect(page.locator(`#product-${removed.product_id}`)).toHaveCount(0);

    const remaining = items.filter((i) => i !== removed);
    const total = await assertCartTable(page, remaining);
    expect(total).toBe(remaining.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0));
  });
});
