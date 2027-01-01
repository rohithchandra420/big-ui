import { test, expect, Page } from '@playwright/test';
import { PASSWORD, login, seedIds } from './helpers';

const API = 'http://localhost:3100';

/** The real login form, without waiting for the home page. */
async function signIn(page: Page, email: string, password: string) {
  const { eventId } = seedIds();
  await page.addInitScript(id => localStorage.setItem('activeEventId', id), eventId);
  await page.goto('/login');
  await page.locator('input[name="username"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('.btn-login').click();
}

test('Reset password: one-time password, then the person chooses their own', async ({ page, browser }, info) => {
  await login(page);
  // Its own sample person per run, so no other test loses its sign-in.
  const email = `tove.${info.project.name}@example.com`;
  const made = await page.request.post(`${API}/createUser`, {
    data: { name: 'Tove Lindqvist', email, password: PASSWORD, roleName: 'VOL', dateOfJoining: '2027-01-01', eventId: seedIds().eventId }
  });
  expect(made.status()).toBe(201);

  await page.goto('/admin/user');
  await page.getByPlaceholder(/name or email/i).first().fill(email);
  await page.getByText(email).first().click();
  await page.getByRole('button', { name: 'Reset password' }).click();
  await page.locator('mat-dialog-container').getByRole('button', { name: 'Reset password' }).click();
  const code = page.locator('.otp-code');
  await expect(code).toHaveText(/^\w{4}-\w{4}-\w{4}$/);
  const oneTime = (await code.textContent())!;
  await page.waitForTimeout(400);   // dialog fade
  await page.screenshot({ path: info.outputPath('reset-panel.png') });

  const context = await browser.newContext({ baseURL: 'http://localhost:4300', viewport: page.viewportSize() });
  const theirs = await context.newPage();
  await signIn(theirs, email, PASSWORD);
  await expect(theirs.locator('.login-error')).toContainText('Invalid credentials');
  await signIn(theirs, email, oneTime);
  await expect(theirs.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();

  // Typing another address does not get round it.
  await theirs.goto('/profile');
  await expect(theirs.locator('app-profile')).toHaveCount(0);

  await signIn(theirs, email, oneTime);
  await theirs.locator('#np-next').fill('Lantern#77');
  await theirs.locator('#np-confirm').fill('Lantern#77');
  await theirs.screenshot({ path: info.outputPath('new-password.png') });
  const fits = await theirs.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBe(true);
  await theirs.getByRole('button', { name: 'Save and continue' }).click();
  await expect(theirs).not.toHaveURL(/\/login$/);
  await theirs.goto('/profile');
  await expect(theirs.locator('app-profile')).toHaveCount(1);
  await context.close();
});
