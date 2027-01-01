import { test, expect } from '@playwright/test';
import { login } from './helpers';

// Hospitality › Stay: Change stay from a person's panel, then what the stays look like.
test('Change stay: only some nights go to another unit; the panel fits the screen', async ({ page }, info) => {
  await login(page);
  await page.goto('/hospitality/stay');
  // Desktop and phone share one seeded database: a changed person is no longer in D-01 tonight.
  const row = page.locator('.hy-nt-r[role="button"]', { hasText: 'D-01' }).first();
  await expect(row).toBeVisible();
  const name = (await row.locator('.hy-nt-n b').innerText()).trim();
  await row.click();
  const panel = page.locator('.sp-panel');
  await panel.getByRole('button', { name: /^(edit_calendar)?\s*Change stay$/ }).click();
  await expect(panel.locator('.sp-title')).toContainText('Change stay · ' + name);

  await panel.getByRole('radio', { name: 'Only some nights' }).click();
  await panel.locator('app-select .app-select-trigger').click();
  await page.locator('.app-select-option', { hasText: 'D-02' }).click();
  await expect(panel.locator('.hy-chg-res.new')).toContainText('D-02');
  const over = await panel.evaluate(el => Math.max(el.scrollWidth - el.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth));
  expect(over).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath('change-panel.png') });

  await panel.getByRole('button', { name: /Save change/ }).click();
  // Back on the person: tonight is the other unit, and D-01 is still in their list
  await expect(panel.locator('.sp-title')).toHaveText(name);
  await expect(panel.locator('.hy-nt-stay')).toContainText('D-02');
  await expect(panel.locator('.hy-all')).toContainText('D-01');
  await expect(panel.getByRole('button', { name: /Add more nights/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('after.png') });

  // Change again, then the Back button returns to the person
  await panel.getByRole('button', { name: /Change stay$/ }).click();
  await expect(panel.locator('.sp-title')).toContainText('Change stay');
  await page.goBack();
  await expect(panel.locator('.sp-title')).toHaveText(name);
  await expect(page).toHaveURL(/\/hospitality\/stay/);
});

// The last person in D-01; the change test takes the first (desktop) and the next one (phone).
test('Moved out early: Free the bed ends the stay', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'one person in the sample data for it');
  await login(page);
  await page.goto('/hospitality/stay');
  const row = page.locator('.hy-nt-r[role="button"]', { hasText: 'D-01' }).last();
  await row.click();
  const panel = page.locator('.sp-panel');
  const inUnit = panel.locator('.hy-nt-stay');
  await expect(inUnit).toContainText('D-01');

  await panel.getByRole('button', { name: /Moved out$/ }).first().click();
  const ask = page.locator('app-confirm-dialog');
  await expect(ask).toContainText('Free the bed from the night of');
  await page.screenshot({ path: info.outputPath('free-bed.png') });
  await ask.getByRole('button', { name: 'Free the bed' }).click();
  await expect(panel).toContainText('No bed on the night of');
});
