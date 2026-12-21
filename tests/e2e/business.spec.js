import { test, expect } from './account-fixture.js';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { staffView } from '../../server/api.js';
import { reserve, report, cashMovement, service, returnDetails, checkSchedule } from '../../src/lib/business.js';
import { parseBackup } from '../../src/lib/operations.js';

const date='2026-12-21';
const unit={ id:1, number:'T-100', type:'City', status:'tersedia', dailyRate:50000, dailyCost:10000 };
const state={schemaVersion:1,revision:1,bikes:[unit],transactions:[],systemSettings:{},rentalRates:{}};
const stored=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('bike-rent-pro:operations')));
async function open(page,route,seed=state) {
  await page.clock.setFixedTime(new Date('2026-12-21T09:00:00+08:00'));
  await page.goto('/');
  await page.evaluate(data=>localStorage.setItem('bike-rent-pro:operations',JSON.stringify(data)),seed);
  await page.goto('/#'+route);
  await page.reload();
  await expect(page.locator('#business')).toBeVisible();
}
test.use({timezoneId:'Asia/Makassar'});

test('booking overlap, isolated staff access and revocation',()=>{
  const r={id:'booking',name:'Private',contact:'555',bikeId:1,durationDays:1,startedAt:'2099-01-01T00:00:00Z',dueAt:'2099-01-02T00:00:00Z'};
  const data=parseBackup(reserve(state,r));
  expect(()=>reserve(data,{...r,id:'two'})).toThrow(/bertabrakan/);
  expect(()=>checkSchedule(data,1,{startedAt:r.dueAt,dueAt:'2099-01-03T00:00:00Z'})).not.toThrow();
  expect(staffView(data,'staff@test.id')).toBeNull();
  const team={...data,staff:['staff@test.id']};
  expect(staffView(team,'STAFF@test.id')).toEqual({role:'staff',bikes:[{number:'T-100',status:'tersedia',bookings:[{startedAt:r.startedAt,dueAt:r.dueAt}]}]});
  expect(staffView({...team,staff:[]},'staff@test.id')).toBeNull();
  expect(parseBackup(team).staff).toBeUndefined();
});

const rental={id:1,date,category:'rental',type:'pendapatan',bikeId:1,bikeNumber:unit.number,amount:50000,costAmount:10000,customerName:'Sari',customerContact:'081-99',note:'Sewa T-100',payments:[{date,amount:15000}]};
test('charges, payments, service, repeat customers and daily cash stay separate',()=>{
  const details=returnDetails(rental,{fee:5000,note:'Ban',repair:false},new Date().toISOString(),date);
  const data=service({...state,transactions:[{...rental,...details},{...rental,id:2,date:'2026-12-20',customerContact:'08199',payments:[]}]},{bikeId:1,date,amount:8000,note:'Ban'});
  const result=report(data,{start:date,end:date});
  expect(result.profit).toBe(37000);
  expect(result.prior.profit).toBe(40000);
  expect(result.customers[0].orders.size).toBe(2);
  expect(result.outstanding.balanceDue).toBe(90000);
  expect(cashMovement(data.transactions,date)).toBe(7000);
});

test('calendar reserves, rejects duplicates and opens the prefilled rental',async({page})=>{
  await open(page,'rental');
  const area=page.locator('#business');
  await area.getByLabel('Unit sepeda').selectOption('1');
  await area.getByLabel('Nama pemesan').fill('Sari');
  await area.getByLabel('Tanggal reservasi').fill('2026-12-22');
  await area.getByText('Simpan reservasi').click();
  await expect(area.getByText('Proses sewa')).toBeVisible();
  await area.getByText('Simpan reservasi').click();
  await expect(area.getByRole('alert')).toContainText('bertabrakan');
  await area.getByText('Proses sewa').click();
  const dialog=page.getByRole('dialog');
  await dialog.getByText('Lanjut ke Pelanggan').click();
  await expect(dialog.getByLabel('Nama Tamu')).toHaveValue('Sari');
  await dialog.getByText('Tinjau Transaksi').click();
  await dialog.getByText('Aktifkan 1 Unit').click();
  await expect(dialog).toHaveCount(0);
  expect((await stored(page)).reservations).toEqual([]);
});

test('inspection, service and cash reconciliation persist after navigation',async({page})=>{
  await open(page,'rental',{...state,bikes:[{...unit,status:'disewa'}],transactions:[rental]});
  await page.getByText('Kerusakan / biaya tambahan').click();
  await page.getByLabel('Kerusakan atau alasan biaya').fill('Rantai');
  await page.getByLabel('Biaya tambahan (Rp)').fill('5000');
  await page.getByLabel('Kirim unit ke bengkel').check();
  await page.getByText('Simpan dan selesaikan rental').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await stored(page)).bikes[0].status).toBe('bengkel');
  expect((await stored(page)).transactions[0].amount).toBe(55000);
  await page.goto('/#fleet');
  const area=page.locator('#business');
  await area.getByLabel('Unit sepeda').selectOption('1');
  await area.getByLabel('Pekerjaan servis').fill('Servis rantai');
  await area.getByLabel('Biaya servis').fill('8000');
  await area.getByText('Catat servis').click();
  await expect(area.getByText(/Servis rantai/)).toBeVisible();
  await page.goto('/#finance');
  await area.getByLabel('Saldo awal').fill('100000');
  await area.getByLabel('Kas fisik').fill('107000');
  await area.getByText('Catat rekonsiliasi').click();
  await expect(area.getByText(/Selisih/)).toContainText('0');
  expect((await stored(page)).closings[0].movement).toBe(7000);
});

test('owner adds and revokes staff and exports readable Excel and PDF',async({page})=>{
  test.setTimeout(60000);
  await open(page,'settings');
  const area=page.locator('#business');
  await area.getByLabel('Email staf').fill('staff@test.id');
  await area.getByText('Beri akses baca').click();
  await area.getByText('Cabut akses').click();
  await expect(area.getByText('Cabut akses')).toHaveCount(0);
  expect((await stored(page)).staff).toEqual([]);
  await page.goto('/#dashboard');
  for (const kind of ['Excel','PDF']) {
    const wait=page.waitForEvent('download',{timeout:20000});
    await area.getByText('Ekspor '+kind).click();
    const download=await wait;
    const path=await download.path();
    if (kind==='Excel'){
      const zip=unzipSync(await readFile(path));
      expect(strFromU8(zip['xl/workbook.xml'])).toContain('Unit aktif di katalog');
      expect(strFromU8(zip['xl/worksheets/sheet2.xml'])).toContain('A2');
      expect(Object.keys(zip).filter(k=>/^xl\/worksheets\/sheet\d+.xml$/.test(k))).toHaveLength(4);
      expect(strFromU8(zip['xl/sharedStrings.xml'] || zip['xl/worksheets/sheet2.xml'])).toContain('T-100');
    } else expect((await readFile(path)).subarray(0,5).toString()).toBe('%PDF-');
  }
});

test('offline, reconnect, manual sync and activity survive reload',async({page,context})=>{
  await open(page,'settings');
  const sync=page.getByRole('button',{name:'Sinkronkan sekarang'});
  await context.setOffline(true);
  await expect(sync).toContainText('Offline');
  await page.evaluate(()=>{
    const key='bike-rent-pro:operations';
    const data=JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key,JSON.stringify({...data,revision:2,staff:['remote@test.id']}));
  });
  await context.setOffline(false);
  await expect(page.getByText('remote@test.id',{exact:false})).toBeVisible();
  await sync.click();
  await expect(sync).toContainText('Tersinkron');
  await page.getByText('Cabut akses').click();
  await expect(page.getByText('Cabut akses')).toHaveCount(0);
  expect((await stored(page)).activity[0]).toMatchObject({revision:3,label:'Akses dicabut.'});
  await page.reload();
  await page.getByRole('tab',{name:'Data & Backup'}).click();
  await expect(page.getByText('Riwayat aktivitas')).toBeVisible();
  await expect(page.getByText('Akses dicabut.')).toBeVisible();
});
