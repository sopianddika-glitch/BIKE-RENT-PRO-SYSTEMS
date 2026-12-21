import { getFinancialEntries, getOutstandingBalances, getRentalFinancials } from './rentalPricing.js';
import { isActiveRental, nextTransactionId } from './recovery.js';

export const overlap = (a, b) => Date.parse(a.startedAt) < Date.parse(b.dueAt) && Date.parse(b.startedAt) < Date.parse(a.dueAt);
export function checkSchedule(state, bikeId, timing, exclude) {
  if (state.reservations?.some(r => r.id !== exclude && r.bikeId === bikeId && overlap(r, timing))) {
    throw new Error('Jadwal bertabrakan dengan reservasi unit ini.');
  }
}
export function reserve(state, entry) {
  const bike = state.bikes.find(b => b.id === entry.bikeId);
  if (!bike || !['tersedia', 'disewa'].includes(bike.status) || !entry.name.trim()
    || !(Date.parse(entry.startedAt) >= Date.now() && Date.parse(entry.dueAt) > Date.parse(entry.startedAt))) {
    throw new Error('Periksa nama, kondisi unit dan waktu reservasi mendatang.');
  }
  const active = state.transactions.filter(t => isActiveRental(t) && Number(t.bikeId) === bike.id);
  if ((bike.status === 'disewa' && !active.length) || active.some(t => !(Date.parse(t.dueAt) <= Date.parse(entry.startedAt)))) {
    throw new Error('Unit masih disewa atau waktu kembali belum pasti.');
  }
  checkSchedule(state, bike.id, entry);
  return { ...state, reservations: [...(state.reservations || []), entry] };
}

export function service(state, { bikeId, date, note, amount }) {
  const bike = state.bikes.find(b => b.id === bikeId);
  if (!bike || !note.trim() || !Number.isSafeInteger(amount) || amount < 0) throw new Error('Periksa data servis.');
  const item = { id: nextTransactionId(state), category: 'service', type: 'pengeluaran', bikeId, bikeNumber: bike.number,
    note: 'Servis ' + bike.number + ' / ' + note.trim(), date, amount, costAmount: 0 };
  return { ...state, transactions: [item, ...state.transactions] };
}

export function returnDetails(t, details, returnedAt, date) {
  if (!details) return {};
  const { note, fee } = details;
  if (!note.trim() || !Number.isSafeInteger(fee) || fee < 0) throw new Error('Periksa catatan dan biaya tambahan.');
  const result = { returnInspection: { note: note.trim(), fee, repair: details.repair, returnedAt } };
  if (fee) {
    result.adjustments = [...(t.adjustments || []), { id: crypto.randomUUID(), date, createdAt: returnedAt, note: note.trim(), amount: fee }];
    const summary = getRentalFinancials({ ...t, ...result });
    result.amount = summary.totalCharge;
    result.grossProfit = summary.grossProfit;
    // Legacy rentals derive their base charge from originalAmount, before adjustments.
    result.originalAmount = t.pricingVersion === 1 ? summary.baseCharge + summary.adjustmentCharge : summary.baseCharge;
  }
  return result;
}

export function previousRange({ start, end }) {
  if (!start || !end || end < start) return null;
  const day = 86400000;
  const a = Date.parse(start), b = Date.parse(end);
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  return { start: iso(a - (b - a + day)), end: iso(a - day) };
}
export function report(state, range) {
  const entries = getFinancialEntries(state.transactions);
  const period = r => entries.filter(e => (!r.start || e.date >= r.start) && (!r.end || e.date <= r.end));
  const sum = list => list.reduce((n, e) => n + Number(e.amount), 0);
  const summarize = list => {
    const revenue = sum(list.filter(e => e.type === 'pendapatan'));
    const expense = sum(list.filter(e => e.type === 'pengeluaran'));
    const cost = list.reduce((n, e) => n + Number(e.costAmount || 0), 0);
    return { revenue, cost, expense, profit: revenue - expense - cost };
  };
  const selected = period(range);
  const previous = previousRange(range);
  const units = state.bikes.map(b => {
    const items = selected.filter(e => Number(e.bikeId) === b.id);
    return [b.number, ...Object.values(summarize(items))];
  });
  const customers = new Map();
  const debts = [];
  for (const t of state.transactions.filter(t => t.category === 'rental')) {
    const contact = String(t.customerContact || '').trim();
    const key = contact.replace(/[\s()-]/g, '').toLowerCase() || 'order-' + (t.rentalGroupId || t.id);
    if (!customers.has(key)) customers.set(key, { name: t.customerName || 'Tamu', contact, orders: new Set(), items: [] });
    const customer = customers.get(key);
    customer.orders.add(t.rentalGroupId || t.id);
    customer.items.push(t);
    const balance = getRentalFinancials(t).balanceDue;
    if (balance !== 0) debts.push([customer.name, t.rentalCode || String(t.id), t.bikeNumber, balance ?? 'Belum diverifikasi']);
  }
  const list = [...customers.values()].sort((a,b) => b.orders.size - a.orders.size);
  return { ...summarize(selected), units, customers: list, debts, previous, prior: previous && summarize(period(previous)),
    outstanding: getOutstandingBalances(state.transactions, range.end || '9999-12-31'),
    utilization: state.bikes.length ? Math.round(100 * state.bikes.filter(b => b.status === 'disewa').length / state.bikes.length) : null };
}

export function cashMovement(transactions, date) {
  return getFinancialEntries(transactions).filter(e => e.date === date).reduce((n,e) =>
    n + (e.entryKind === 'payment' || e.entryKind === 'manual' ? (e.type === 'pengeluaran' ? -1 : 1) * Number(e.amount) : 0), 0);
}
