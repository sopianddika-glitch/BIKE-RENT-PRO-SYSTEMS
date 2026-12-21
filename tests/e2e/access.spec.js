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

test('session expiry and unchanged revisions never replay operations',async({page})=>{
  const user={id:'fixture',name:'Account',email,emailVerified:true};
  const session={userId:user.id,id:'fixture-session',expiresAt:'2099-01-01T00:00:00Z'};
  await page.route(authUrl+'/get-session',route=>route.fulfill({json:{user,session}}));
  await page.route(authUrl+'/token',route=>route.fulfill({json:{token:'fixture'}}));
  let checks=0;
  const methods=[];
  await page.route('**/api/operations**',route=>{
    methods.push(route.request().method());
    if(route.request().url().includes('since=4')){
      checks++;
      return route.fulfill({status:checks===1?204:401});
    }
    return route.fulfill({json:{revision:4,bikes:[],transactions:[],systemSettings:{businessName:'Fixture',defaultDashboardRange:'hari'},rentalRates:{}}});
  });
  await page.goto('/');
  const sync=page.getByRole('button',{name:'Sinkronkan sekarang'});
  await sync.click({timeout:6000});
  await expect.poll(()=>checks).toBe(1);
  await expect(sync).toContainText('Tersinkron');
  await sync.click();
  await expect(page.getByRole('button',{name:'Masuk kembali',exact:true})).toContainText('Sesi habis');
  expect(methods.every(method=>method==='GET')).toBe(true);
});

test('large guest edit requires backup of the current revision and explicit confirmation',async({page})=>{
  await page.goto('/#settings');
  await page.evaluate(()=>sessionStorage.setItem('bike-rent-pro:guest',JSON.stringify({
    revision:3, bikes:[],transactions:[{id:1,date:'2026-12-01',category:'manual',type:'pendapatan',amount:100,note:'a'.repeat(1100000)}],
    rentalRates:{},systemSettings:{businessName:'Old'}
  })));
  await page.reload();
  const revision=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('bike-rent-pro:guest')).revision);
  const tab=name=>page.getByRole('tab',{name}).click();
  await tab('Bisnis & Workflow');
  await page.getByLabel('Nama usaha').fill('First');
  await expect(page.getByText(/Ruang backup otomatis tidak cukup/).first()).toBeVisible();
  expect(await revision()).toBe(3);
  await tab('Data & Backup');
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Unduh Backup',exact:true}).click();
  expect(await (await pending).failure()).toBeNull();
  await tab('Bisnis & Workflow');
  page.once('dialog',d=>d.dismiss());
  await page.getByLabel('Nama usaha').fill('Second');
  await expect(page.getByText(/Penyimpanan dibatalkan/).first()).toBeVisible();
  expect(await revision()).toBe(3);
  page.once('dialog',d=>d.accept());
  await page.getByLabel('Nama usaha').fill('Third');
  await expect.poll(revision).toBe(4);
  await page.getByLabel('Nama usaha').fill('Fourth');
  await expect(page.getByText(/Ruang backup otomatis tidak cukup/).first()).toBeVisible();
  expect(await revision()).toBe(4);
});

test('cloud client sends the complete v8 envelope and stops on an incompatible API',async({page})=>{
  const user={id:'fixture',name:'Account',email,emailVerified:true};
  const session={userId:user.id,id:'fixture-session',expiresAt:'2099-01-01T00:00:00Z'};
  await page.route(authUrl+'/get-session',route=>route.fulfill({json:{user,session}}));
  await page.route(authUrl+'/token',route=>route.fulfill({json:{token:'fixture'}}));
  const writes=[];
  await page.route('**/api/operations**',route=>{
    if(route.request().method()==='PUT'){
      writes.push(route.request().postDataJSON());
      return route.fulfill({status:426,json:{requiredVersion:9}});
    }
    return route.fulfill({json:{revision:8,bikes:[],transactions:[],systemSettings:{businessName:'Fixture',defaultDashboardRange:'hari'},rentalRates:{},staff:['staff@example.invalid']}});
  });
  await page.goto('/#settings');
  await page.getByRole('tab',{name:'Bisnis & Workflow'}).click();
  await page.getByLabel('Nama usaha').fill('New name');
  await expect(page.getByText(/Versi aplikasi sudah lama/).first()).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({revision:8,schemaVersion:8,archived:[],closings:[],reservations:[],staff:['staff@example.invalid']});
  expect(writes[0].activity[0].revision).toBe(9);
  expect(writes[0].history[0].revision).toBe(8);
});
