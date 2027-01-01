import { test, expect } from '@playwright/test';
import { PASSWORD, login, seedIds } from './helpers';

const API = 'http://localhost:3100';

test('Email users: save a template, send, see it in the history and the report', async ({ page }, info) => {
  await login(page);
  const phone = info.project.name !== 'desktop' && (page.viewportSize()?.width || 0) < 700;
  const email = `ilse.${info.project.name}@example.com`;
  const made = await page.request.post(`${API}/createUser`, {
    data: { name: 'Ilse Brandvold', email, password: PASSWORD, roleName: 'VOL', dateOfJoining: '2027-01-01', eventId: seedIds().eventId }
  });
  expect(made.status()).toBe(201);

  await page.goto('/admin/user');
  if (!phone) {
    await page.getByPlaceholder(/name or email/i).first().fill(email);
    await page.locator('tbody .pick-box').first().check();
    await page.locator('.staff-bar').getByRole('button', { name: 'Email' }).click();
  } else {
    await page.getByPlaceholder(/name or email/i).first().fill(email);
    await page.locator('.pc-card .cb-wrap').first().click();
    await page.getByRole('button', { name: /^Actions/ }).click();
    await page.getByRole('menuitem', { name: 'Email' }).click();
  }

  const dialog = page.locator('mat-dialog-container');
  await expect(dialog.getByText('Email Ilse Brandvold')).toBeVisible();
  await dialog.locator('app-select').click();
  await page.getByRole('option', { name: /Joining details/ }).click();
  await expect(dialog.locator('#ue-subject')).toHaveValue(/joining details/);
  await dialog.getByRole('button', { name: 'Save as template' }).click();
  const template = `Arrival note ${info.project.name}`;
  await dialog.locator('#ue-tpl').fill(template);
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('dialog.png') });
  await dialog.getByRole('button', { name: 'Save template' }).click();
  await expect(dialog.locator('app-select')).toContainText(template);

  await dialog.getByRole('tab', { name: 'Preview' }).click();
  await expect(dialog.frameLocator('iframe').getByText('Hi Ilse')).toBeVisible();
  await expect(dialog.frameLocator('iframe').getByText('The BiG team')).toBeVisible();
  await page.waitForTimeout(500);   // large banner image
  await page.screenshot({ path: info.outputPath('preview.png') });
  const fits = await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= window.innerWidth);
  expect(fits).toBe(true);
  // The isolated stack has no mail server: the send is recorded as failed, nothing leaves the PC.
  await dialog.getByRole('button', { name: 'Send to Ilse Brandvold' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByText(email).first().click();
  const emails = page.locator('.panel app-user-emails');
  await expect(emails.locator('.eh-item')).toHaveCount(1, { timeout: 30_000 });
  await emails.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('panel.png') });
  await emails.getByText('See in Email Report').click();
  await expect(page).toHaveURL(/email-report\?user=/);
  await expect(page.getByText('To Ilse Brandvold').first()).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('report.png') });
});

test('A selected applicant: confirmation email opens filled in and goes into their history', async ({ page }, info) => {
  await login(page);
  const event = seedIds().eventId;
  const row = info.project.name === 'phone' ? 3 : 2;   // one form row per run: the two projects share the database
  const name = row === 3 ? 'Corin Hasselby' : 'Petra Lunde';
  const headers = ['Form row', 'Score', 'Name', 'Email'];
  const imported = await page.request.post(`${API}/volunteers/applicants/import`, {
    data: {
      event,
      responses: { headers: ['Timestamp', 'Email', 'Name', 'Phone Number'], rows: [{ formRow: row, values: ['2026-12-01T10:00:00Z', `applicant${row}@example.com`, name, '+91 90000 11111'] }] },
      scored: [{ list: 'shortlist', headers, rows: [[String(row), '80', name, '']] }]
    }
  });
  expect(imported.ok()).toBe(true);
  const list = await (await page.request.get(`${API}/volunteers/applicants?event=${event}`)).json();
  const id = list.rows.find((r: { name: string }) => r.name === name)._id;
  const interview = await page.request.put(`${API}/volunteers/applicants/${id}/interview`, { data: { score: 8, notes: 'Calm and clear', answers: [], finish: true } });
  expect(interview.ok()).toBe(true);
  const selected = await page.request.post(`${API}/volunteers/applicants/${id}/select`, { data: { password: PASSWORD, dateOfJoining: '2027-01-02' } });
  expect(selected.status()).toBe(201);

  await page.goto('/volunteers/applicants');
  await page.getByText(name).first().click();
  await page.getByRole('button', { name: 'Send confirmation email' }).click();
  const dialog = page.locator('mat-dialog-container');
  await expect(dialog.locator('#ue-subject')).toHaveValue(/You're in/);
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('confirmation.png') });
  await dialog.getByRole('button', { name: `Send to ${name}` }).click();
  await expect(dialog).toHaveCount(0);
  const emails = page.locator('app-user-emails');
  await expect(emails.getByText("You're in! Volunteering at BiG 7.0")).toBeVisible({ timeout: 30_000 });
  await emails.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('applicant.png') });
});
