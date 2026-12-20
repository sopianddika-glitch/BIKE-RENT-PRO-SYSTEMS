import { expect, test } from '@playwright/test';
import { authUrl } from '../../src/lib/authUrl.js';

const email = 'demo@example.invalid';
const password = 'example-password';
const formSubmit = page => page.locator('form button:not([type="button"])');

// Keep CI independent of email delivery. Use the real Neon SDK and intercept its HTTP calls.
test.beforeEach(async ({ page }) => {
  await page.route(authUrl + '/**', route => {
    if (route.request().url().endsWith('/get-session')) return route.fulfill({ json: null });
    return route.fulfill({ status: 503, json: { message: 'Unexpected request' } });
  });
});

test('unverified email opens OTP entry and invalid OTP permits a retry', async ({ page }) => {
  await page.route(authUrl + '/sign-in/email', route => route.fulfill({
    status: 403, json: { code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' },
  }));
  await page.route(authUrl + '/email-otp/verify-email', route => route.fulfill({
    status: 400, json: { code: 'INVALID_OTP', message: 'Invalid OTP' },
  }));
  await page.goto('/');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Kata sandi', { exact: true }).fill(password);
  await formSubmit(page).click();
  const otp = page.getByLabel('Kode verifikasi');
  await otp.fill('000000');
  await formSubmit(page).click();
  await expect(page.getByRole('status')).toContainText('Periksa kode');
  await expect(otp).toBeEnabled();
  await expect(page.getByRole('banner')).toHaveCount(0);
});

test('registration and recovery use distinct email OTP endpoints', async ({ page }) => {
  const calls = [];
  for (const path of ['sign-up/email', 'email-otp/verify-email', 'email-otp/request-password-reset', 'email-otp/reset-password']) {
    await page.route(authUrl + '/' + path, route => {
      const body = route.request().postDataJSON();
      calls.push([path, body.email, body.otp]);
      return route.fulfill({ json: { success: true } });
    });
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'Daftar', exact: true }).click();
  await page.getByLabel('Nama', { exact: true }).fill('Demo');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel(/Kata sandi baru/).fill(password);
  await formSubmit(page).click();
  await page.getByLabel('Kode verifikasi').fill('123456');
  await formSubmit(page).click();
  await page.getByRole('button', { name: 'Lupa kata sandi?' }).click();
  await formSubmit(page).click();
  await page.getByLabel('Kode verifikasi').fill('654321');
  await page.getByLabel(/Kata sandi baru/).fill('new-' + password);
  await formSubmit(page).click();
  await expect(page.getByRole('status')).toContainText('Kata sandi diperbarui');
  expect(calls).toEqual([
    ['sign-up/email', email, undefined],
    ['email-otp/verify-email', email, '123456'],
    ['email-otp/request-password-reset', email, undefined],
    ['email-otp/reset-password', email, '654321'],
  ]);
});

test('guest session survives reload and ends without accessing cloud data', async ({ page }) => {
  const requests = [];
  await page.route('**/api/operations', route => {
    requests.push(route.request().method());
    return route.abort();
  });
  await page.goto('/');
  const guest = page.getByRole('button', { name: 'Masuk sebagai tamu' });
  await guest.click();
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await page.getByRole('tab', { name: 'Bisnis & Workflow' }).click();
  await page.getByLabel('Nama usaha').fill('Pengujian tamu');
  await page.reload();
  await page.getByRole('tab', { name: 'Bisnis & Workflow' }).click();
  await expect(page.getByLabel('Nama usaha')).toHaveValue('Pengujian tamu');
  await page.getByRole('tab', { name: 'Akun' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Akhiri sesi tamu' }).click();
  await expect(guest).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('bike-rent-pro:guest'))).toBeNull();
  expect(requests).toEqual([]);
});
