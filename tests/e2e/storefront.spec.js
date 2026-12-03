import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'test-results/screenshots');

async function goToStorefront(page) {
  // Navigate via legacy hash URL so tests work seamlessly before and after BrowserRouter migration
  await page.goto('/#/browse');
  await expect(page.getByRole('heading', { name: 'Triya Designs Shop' })).toBeVisible();
}

test.describe('Triya Designs E-Commerce Milestone 1 CUJs', () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('CUJ 1: Storefront browse, category filter, and hybrid DIGITAL companion link inside modal', async ({
    page,
  }) => {
    await goToStorefront(page);

    // Verify hybrid DIGITAL companion link is NOT shown on the product card itself
    await expect(page.getByTestId('digital-companion-TR-CONF-NAME')).toHaveCount(0);

    // Open product detail modal and verify hybrid DIGITAL companion link inside the modal
    await page
      .getByRole('heading', { name: /Custom Name Confetti/i })
      .click();
    const digitalCompanionLink = page.getByTestId('digital-companion-TR-CONF-NAME');
    await expect(digitalCompanionLink).toBeVisible();
    await expect(digitalCompanionLink).toContainText('Prefer to DIY?');
    await page.getByRole('button', { name: 'Close product modal' }).click();

    // Filter by category tag
    await page.getByRole('button', { name: 'Confetti', exact: true }).click();
    await expect(
      page.getByText('Custom Name Confetti | Hand-Lettered Cursive Party Decor')
    ).toBeVisible();
    await expect(page.getByText('Minimalist Trash & Recycling Icon Decals')).toBeHidden();

    // Reset back to All for clean storefront screenshot
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(page.getByText('Minimalist Trash & Recycling Icon Decals')).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-storefront.png'),
      fullPage: false,
    });
  });

  test('CUJ 2: Multi-option variant selection with live photo swap, price update, and personalization note', async ({
    page,
  }) => {
    await goToStorefront(page);

    // 1. Live photo swap + price update on Glitter Diamond Ring Confetti
    await page
      .getByRole('heading', { name: /Glitter Diamond Ring Confetti/i })
      .click();

    const modalImg = page.locator('img[alt*="Glitter Diamond Ring Confetti"]').last();
    const initialSrc = await modalImg.getAttribute('src');
    expect(initialSrc).toBeTruthy();

    // Swap to Glitter Silver -> photo src changes
    await page.getByRole('button', { name: /Glitter Silver/i }).click();
    await expect(modalImg).not.toHaveAttribute('src', initialSrc);

    // Swap to Blush Pink & White -> price updates from $13.50 to $15.00
    await page.getByRole('button', { name: /Blush Pink & White/i }).click();
    await expect(page.getByRole('button', { name: /Add to Bag · \$15\.00/i })).toBeVisible();

    await page.getByRole('button', { name: 'Close product modal' }).click();

    // 2. Variant price update + personalization note on Custom Name Confetti
    await page
      .getByRole('heading', { name: /Custom Name Confetti/i })
      .click();
    await page.getByRole('button', { name: /100 Pieces/i }).click();
    await expect(page.getByRole('button', { name: /Add to Bag · \$21\.00/i })).toBeVisible();

    const noteInput = page.locator('#personalization-note');
    await noteInput.fill('Maya & Aarav — Gold Glitter');
    await expect(noteInput).toHaveValue('Maya & Aarav — Gold Glitter');

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-variant-modal.png'),
      fullPage: false,
    });
  });

  test('CUJ 3: 1-click Add to Bag on single-option item and free-shipping progress bar unlocking', async ({
    page,
  }) => {
    await goToStorefront(page);

    // Single-option Graduation Confetti has direct 1-click "Add to Bag" button on card
    const gradCard = page
      .locator('div', {
        has: page.getByRole('heading', { name: /Graduation Confetti/i }),
      })
      .filter({ has: page.getByRole('button', { name: /^Add to Bag$/ }) })
      .first();

    await gradCard.getByRole('button', { name: /^Add to Bag$/ }).click();

    // Bag drawer opens showing progress toward free shipping
    const bagDialog = page.getByRole('dialog');
    await expect(bagDialog).toBeVisible();
    await expect(bagDialog.getByText(/more for FREE US shipping!/i)).toBeVisible();

    // Increase quantity until subtotal ($11.50 * 5 = $57.50) crosses free shipping threshold
    const incBtn = bagDialog.getByRole('button', { name: 'Increase quantity' });
    for (let i = 0; i < 4; i += 1) {
      await incBtn.click();
    }

    await expect(bagDialog.getByText('You unlocked FREE US shipping!')).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-bag-free-shipping.png'),
      fullPage: false,
    });
  });

  test('CUJ 4: Order Lookup (/order/lookup) privacy-safe status view', async ({ page }) => {
    await goToStorefront(page);
    await page.getByRole('link', { name: 'Track Order' }).first().click();

    await expect(page.getByRole('heading', { name: 'Track Your Order' })).toBeVisible();

    // Use one of the quick-fill sample order buttons
    const sampleBtn = page.getByRole('button', { name: /ord_TR260415B/i });
    await expect(sampleBtn).toBeVisible();
    await sampleBtn.click();

    // Verify status & city/state are shown while full street address is NOT leaked
    await expect(page.getByText('ord_TR260415B').first()).toBeVisible();
    await expect(page.getByText(/Portland, OR/i)).toBeVisible();
    await expect(page.getByText('1840 Willow Creek Dr')).toHaveCount(0);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '04-order-lookup.png'),
      fullPage: false,
    });
  });

  test('CUJ 5: "Having Issues?" support modal pre-filling screen context', async ({ page }) => {
    await goToStorefront(page);

    await page.getByRole('button', { name: /Having issues\? Tell us/i }).click();

    const dialog = page.getByRole('dialog', { name: 'Report an issue' });
    await expect(dialog).toBeVisible();

    // Verify screen context select is pre-filled to "Storefront"
    const contextSelect = dialog.locator('select');
    await expect(contextSelect).toHaveValue('Storefront');

    await dialog.locator('textarea').fill('Testing support diagnostics capture from storefront.');

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '05-support-modal.png'),
      fullPage: false,
    });

    await dialog.getByRole('button', { name: /Send Note/i }).click();
    await expect(dialog.getByText(/support@triyadesigns\.com/i)).toBeVisible();
  });

  test('CUJ 6: Fulfillment view (/admin/orders) with Printable Packing Slip (normal vs gift mode)', async ({
    page,
  }) => {
    await goToStorefront(page);
    await page.getByRole('link', { name: /Fulfillment/i }).click();

    await expect(page.getByRole('button', { name: 'Packing Slip' })).toBeVisible();
    await page.getByRole('button', { name: 'Packing Slip' }).click();

    const slipDialog = page.getByRole('dialog', { name: 'Printable Packing Slip' });
    await expect(slipDialog).toBeVisible();

    // Normal mode displays item prices and order totals
    await expect(slipDialog.getByTestId('packing-slip-totals')).toBeVisible();
    await expect(slipDialog.getByTestId('packing-slip-item-price').first()).toBeVisible();

    // Toggle Gift Mode -> all prices hidden and Gift banner shown
    await slipDialog.getByTestId('toggle-gift-mode').click();
    await expect(slipDialog.getByTestId('gift-slip-banner')).toBeVisible();
    await expect(slipDialog.getByTestId('packing-slip-totals')).toHaveCount(0);
    await expect(slipDialog.getByTestId('packing-slip-item-price')).toHaveCount(0);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06-packing-slip-gift.png'),
      fullPage: false,
    });
  });

  test('CUJ 7: Post-checkout /order/success sanitized receipt view', async ({ page }) => {
    await page.goto('/order/success?session_id=cs_demo_confirmed');

    await expect(page.getByText('Order Confirmed')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Thank you, Ananya!/i })).toBeVisible();
    await expect(page.getByText(/Austin, TX/i)).toBeVisible();
    // Privacy check: full street address never rendered
    await expect(page.getByText('742 Cedar Grove Ln')).toHaveCount(0);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '07-order-success.png'),
      fullPage: false,
    });
  });

  test('CUJ 8: FAQ (/faq) and Draft Legal Policy (/policies/returns) pages', async ({ page }) => {
    await page.goto('/faq');
    await expect(page.getByRole('heading', { name: 'Frequently Asked Questions' })).toBeVisible();
    await expect(page.getByText(/flat \$4\.99/i)).toBeVisible();

    await page.getByRole('link', { name: /Shipping & Returns/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Shipping & Return Policy' })).toBeVisible();
    await expect(page.getByText(/Draft for Owner Review/i)).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '08-faq-and-policies.png'),
      fullPage: false,
    });
  });
});
