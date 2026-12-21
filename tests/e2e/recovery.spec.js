import { expect, test } from './account-fixture.js';
import { changeArchive, nextTransactionId, withHistory } from '../../src/lib/recovery.js';
import { parseBackup } from '../../src/lib/operations.js';

const rental = { id: 9, category: 'rental', type: 'pendapatan', date: '2026-12-21', note: 'Rental A',
  bikeId: 1, bikeNumber: 'A', amount: 50000, payments: [], extensionHistory: [] };
const initial = { bikes: [{ id: 1, number: 'A', type: 'Bicycle', status: 'disewa' }],
  transactions: [rental], revision: 1, rentalRates: {}, systemSettings: {} };

test('archive protects active bikes, transaction IDs and payment records', () => {
  expect(() => changeArchive(initial, 9, false, false)).toThrow(/Konfirmasikan/);
  const archived = changeArchive(initial, 9, false, true);
  expect(archived.bikes[0].status).toBe('tersedia');
  expect(nextTransactionId(archived)).toBe(10);
  expect(() => changeArchive({ ...archived, transactions: [{ ...rental, id: 10 }] }, 9, true, true)).toThrow(/Unit berubah/);
  expect(() => changeArchive({ ...archived, bikes: [] }, 9, true, true)).toThrow(/Unit berubah/);
  expect(() => parseBackup({ ...archived, transactions: [rental] })).toThrow(/duplikat/);
  const restored = changeArchive(parseBackup(archived), 9, true, true);
  expect(restored.transactions[0]).toMatchObject(rental);
  expect(restored.bikes[0].status).toBe('disewa');
  expect(restored.archived).toEqual([]);
});

test('backups are bounded, flat and validated across repeated writes', () => {
  let state = initial;
  for (let revision = 2; revision <= 9; revision++) {
    state = { ...parseBackup(withHistory(state, state, false)), revision };
  }
  expect(state.history.map(item => item.revision)).toEqual([8, 7, 6, 5, 4]);
  expect(state.history.every(item => !item.snapshot.history)).toBe(true);
  state.history[0].snapshot.history = [];
  expect(() => parseBackup(state)).toThrow(/backup/);
});

test('partial legacy storage never imports sample rentals', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { readOperations } = await import('/src/lib/operations.js');
    localStorage.setItem('bike-rent-pro:system-settings', '{}');
    try { return readOperations(); } catch (error) { return error.message; }
  });
  expect(result).toContain('tidak dapat dibaca');
});

test('backup v8 protects modern collections and checks active rental intervals',async()=>{
  const {backupDocument}=await import('../../src/lib/operations.js');
  const reservation={id:'r',bikeId:1,name:'Test',contact:'',durationDays:1,startedAt:'2027-01-01T00:00:00Z',dueAt:'2027-01-02T00:00:00Z'};
  const active={...rental,startedAt:reservation.startedAt,dueAt:reservation.dueAt};
  const doc=backupDocument({...initial,staff:['private@example.invalid'],transactions:[active],reservations:[reservation]});
  expect(doc.schemaVersion).toBe(8);
  expect(doc.staff).toBeUndefined();
  expect(()=>parseBackup(doc)).toThrow(/rental aktif/);
  expect(()=>parseBackup({...doc,transactions:[rental]})).toThrow(/belum pasti/);
  expect(()=>parseBackup({...doc,transactions:[{...active,status:'selesai'}]})).not.toThrow();
  const valid={...doc,transactions:[],closings:[{date:'2026-12-21',opening:0,counted:0,movement:0,adjustment:0,note:''}],
    archived:[{archivedAt:reservation.startedAt,transaction:rental}]};
  const restored=parseBackup(JSON.parse(JSON.stringify(valid)));
  expect(restored.archived[0].transaction.id).toBe(9);
  expect(restored.reservations).toEqual(valid.reservations);
  expect(restored.closings).toEqual(valid.closings);
  expect(()=>parseBackup({...valid,closings:undefined})).toThrow(/tidak lengkap/);
  for(let schemaVersion=1;schemaVersion<=7;schemaVersion++) expect(parseBackup({...initial,schemaVersion}).transactions).toHaveLength(1);
});

test('large versions and absolute capacity limit are distinguished',()=>{
  const large={...initial,systemSettings:{businessName:'A'.repeat(5400000)}};
  expect(withHistory(large,large,false).history).toHaveLength(0);
  expect(()=>withHistory(initial,large,true)).toThrow(/kapasitas/);
});
