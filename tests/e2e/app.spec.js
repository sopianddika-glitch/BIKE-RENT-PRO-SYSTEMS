import { expect, test } from './account-fixture.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
});

test('penyewaan multi-unit, setoran, dan pengembalian kelompok terhubung', async ({ page }) => {
  test.setTimeout(60000);
  await expect(page).toHaveTitle(/Dashboard \| Bike Rent Pro Systems/);
  await expect(page.getByText('Operasi Hari Ini')).toBeVisible();
  await expect(page.getByText('Unit Baru', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: /Mulai Sewa/ }).click();
  await expect(page.getByRole('heading', { name: 'Rental', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Penyewaan Baru' })).toBeVisible();
  await page.getByRole('button', { name: 'Pilih S-001 / Mountain Bike' }).click();
  await page.getByRole('button', { name: 'Pilih S-004 / City Bike' }).click();
  await page.getByRole('button', { name: 'Lanjut ke Pelanggan' }).click();
  await page.getByLabel('Nama Tamu').fill('Tamu Pengujian');
  await page.getByLabel('Kontak').fill('081234567890');
  await page.getByLabel('Catatan').fill('Pengujian alur operasional');
  await page.getByRole('button', { name: 'Tinjau Transaksi' }).click();
  await expect(page.getByText('2 sepeda')).toBeVisible();
  await expect(page.getByTestId('booking-price-1')).toContainText('Total Rental: Rp 50.000');
  await page.getByLabel('Penyesuaian S-004', { exact: true }).fill('10000');
  await page.getByLabel('Alasan penyesuaian S-004').fill('Tambahan layanan disepakati');
  await expect(page.getByText('Rp 110.000')).toBeVisible();
  await page.getByRole('button', { name: 'Aktifkan 2 Unit' }).click();
  await expect(page.getByText('2 unit untuk Tamu Pengujian berhasil diaktifkan.')).toBeVisible();

  const activeRental = page.getByRole('article').filter({ hasText: 'Tamu Pengujian' });
  await expect(activeRental).toContainText('S-001');
  await expect(activeRental).toContainText('S-004');
  await expect(activeRental).toContainText('Rp 110.000');

  await page.getByRole('button', { name: 'Keuangan', exact: true }).click();
  await expect(page.getByText('Sewa S-001 / Tamu Pengujian / Pengujian alur operasional')).toBeVisible();
  await expect(page.getByText('Sewa S-004 / Tamu Pengujian / Pengujian alur operasional')).toBeVisible();
  await page.getByRole('button', { name: 'Tandai Disetor' }).first().click();
  await expect(page.getByText('Setoran rental ditandai selesai.')).toBeVisible();

  await page.getByRole('button', { name: 'Rental', exact: true }).click();
  await page.getByRole('article').filter({ hasText: 'Tamu Pengujian' }).getByRole('button', { name: 'Kembalikan Semua' }).click();
  await expect(page.getByText('2 unit selesai disewa dan kembali tersedia.')).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'Tamu Pengujian' })).toHaveCount(0);
});

test('rate per unit terhubung ke rental dan terpisah dari referensi harga lama', async ({ page }) => {
  await page.getByRole('button', { name: 'Unit', exact: true }).click();
  await page.getByRole('button', { name: 'Tambah Unit' }).click();
  await page.getByLabel('Nomor Unit').fill('S-008');
  await page.getByLabel('Tipe Sepeda').fill('Hybrid Bike');
  await page.getByLabel('Catatan').fill('Unit pengujian integrasi');
  await page.getByLabel('Rate Harian', { exact: true }).fill('50000');
  await page.getByLabel('Modal Harian', { exact: true }).fill('32000');
  await page.getByRole('button', { name: 'Simpan Unit' }).click();

  const newBikeRow = page.getByRole('row').filter({ hasText: 'S-008' });
  await expect(newBikeRow).toContainText('Hybrid Bike');
  await expect(newBikeRow.getByLabel('Status S-008')).toHaveValue('tersedia');

  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Hybrid Bike' })).toContainText('Rp 20.000');
  await page.getByLabel('Modal Hybrid Bike').fill('10000');
  await expect(page.getByRole('row').filter({ hasText: 'Hybrid Bike' })).toContainText('Rp 40.000');

  await page.getByRole('button', { name: 'Rental', exact: true }).click();
  await page.getByRole('button', { name: 'Buat Penyewaan' }).click();
  await page.getByRole('button', { name: 'Pilih S-008 / Hybrid Bike' }).click();
  await page.getByRole('button', { name: 'Lanjut ke Pelanggan' }).click();
  await page.getByLabel('Nama Tamu').fill('Tamu Harga Dinamis');
  await page.getByRole('button', { name: 'Tinjau Transaksi' }).click();
  await expect(page.getByText('Total Rental: Rp 50.000', { exact: true })).toBeVisible();
  await expect(page.getByTestId(/^booking-price-/).getByText('Rp 32.000', { exact: true })).toBeVisible();
  await expect(page.getByText('Rp 18.000', { exact: true })).toBeVisible();
});

test('pengelolaan tipe armada menambah, mengubah, dan menghapus tipe tanpa unit', async ({ page }) => {
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await expect(page.getByRole('heading', { name: 'Daftar tipe armada' })).toBeVisible();

  await page.getByLabel('Nama tipe').fill('Tandem Bike');
  await page.getByLabel('Modal referensi').fill('25000');
  await page.getByLabel('Harga referensi', { exact: true }).fill('60000');
  await page.getByRole('button', { name: 'Tambah', exact: true }).click();

  const typeRow = page.getByRole('row').filter({ hasText: 'Tandem Bike' });
  await expect(typeRow).toContainText('Rp 35.000');
  await page.getByLabel('Harga tamu Tandem Bike').fill('70000');
  await expect(typeRow).toContainText('Rp 45.000');

  await page.getByLabel('Nama tipe').fill('Tandem Bike');
  await page.getByRole('button', { name: 'Tambah', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Tipe sepeda sudah tersedia.');
  await expect(typeRow).toHaveCount(1);

  await page.getByLabel('Nama tipe').fill('');
  await page.getByLabel('Hapus tipe Tandem Bike').click();
  await expect(typeRow).toHaveCount(0);
});

test('pengaturan workflow mengendalikan penomoran dan dashboard secara dinamis', async ({ page }) => {
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await page.getByRole('tab', { name: 'Bisnis & Workflow' }).click();
  await page.getByLabel('Nama usaha').fill('Rental Pantai Bali');
  await page.getByLabel('Lokasi / etalase').fill('Etalase Sanur');
  await page.getByLabel('Awalan unit').fill('BR');
  await page.getByLabel('Jumlah digit').fill('4');
  await page.getByLabel('Kode sewa').fill('RNT');
  await expect(page.getByText('BR-0001', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Unit', exact: true }).click();
  await page.getByRole('button', { name: 'Tambah Unit' }).click();
  await expect(page.getByLabel('Nomor Unit')).toHaveValue('BR-0001');
  await page.getByLabel('Tipe Sepeda').fill('Beach Cruiser');
  await page.getByLabel('Catatan').fill('Stok etalase Sanur');
  await page.getByRole('button', { name: 'Simpan Unit' }).click();

  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await page.getByRole('tab', { name: 'Dashboard' }).click();
  await page.getByLabel('Periode bawaan').selectOption('bulan');
  await page.getByRole('switch', { name: 'Aktivitas terbaru' }).click();
  await expect(page.getByRole('switch', { name: 'Aktivitas terbaru' })).toHaveAttribute('aria-checked', 'false');

  await page.getByRole('button', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Direktori Nomor Unit' })).toBeVisible();
  await expect(page.getByRole('button', { name: /BR-0001/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bulan', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Aktivitas Terbaru')).toHaveCount(0);

  await page.reload();
  const savedSettings = await page.evaluate(() => JSON.parse(window.localStorage.getItem('bike-rent-pro:operations')).systemSettings);
  expect(savedSettings.businessName).toBe('Rental Pantai Bali');
  expect(savedSettings.rentalCodePrefix).toBe('RNT');
  await expect(page.getByRole('button', { name: /BR-0001/ })).toBeVisible();
});

test('metadata, navigasi, dan layout responsif tetap konsisten', async ({ page }, testInfo) => {
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /armada/i);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://sopianddika-glitch.github.io/BIKE-RENT-PRO-SYSTEMS/',
  );
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /site\.webmanifest$/);

  const navigation = page.getByRole('navigation', {
    name: testInfo.project.name === 'mobile-chrome' ? 'Navigasi utama mobile' : 'Navigasi utama',
    exact: true,
  });
  const pages = [
    ['Dashboard', 'dashboard'],
    ['Rental', 'rental'],
    ['Unit', 'fleet'],
    ['Keuangan', 'finance'],
    ['Pengaturan', 'settings'],
  ];
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole('button')).toHaveText(pages.map(([label]) => label));

  for (const [pageName, route] of pages) {
    const menuItem = navigation.getByRole('button', { name: pageName, exact: true });
    await menuItem.click();
    await expect(page).toHaveURL(new RegExp(`#${route}$`));
    await expect(menuItem).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1, name: pageName, exact: true })).toBeVisible();
    await expect(page).toHaveTitle(`${pageName} | Bike Rent Pro Systems`);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: pageName, exact: true })).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow, `${pageName} tidak boleh memiliki overflow horizontal`).toBe(false);
  }
});
