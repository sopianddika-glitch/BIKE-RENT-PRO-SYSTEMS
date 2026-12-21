import { isRentalClosed, isValidTimestamp } from './rentalDuration.js';
import { initialBikes, initialRentalRates, initialSystemSettings, initialTransactions } from '../data/seed.js';
import { normalizeBike, normalizeSystemSettings, normalizeTransaction } from './domain.js';
import { getRentalFinancials } from './rentalPricing.js';
import { withRevisionFence } from './revisionFence.js';

export const BACKUP_VERSION = 8;

export function backupDocument(state) {
  const { bikes, transactions, rentalRates, systemSettings, demo = false, reservations = [], closings = [], archived = [], activity = [] } = state;
  return { schemaVersion: BACKUP_VERSION, exportedAt: new Date().toISOString(), bikes, transactions, rentalRates,
    systemSettings, demo, reservations, closings, archived, activity };
}

export const OPERATIONS_KEY = 'bike-rent-pro:operations';
const LEGACY_KEYS = {
  bikes: 'bike-rent-pro:bikes',
  transactions: 'bike-rent-pro:transactions',
  rentalRates: 'bike-rent-pro:rental-rates',
  systemSettings: 'bike-rent-pro:system-settings',
};
export const STORAGE_READ_ERROR = 'Data operasional tidak dapat dibaca. Periksa penyimpanan browser dan backup data.';
export const STORAGE_WRITE_ERROR = 'Penyimpanan gagal. Perubahan belum diterapkan. Periksa ruang penyimpanan browser lalu coba lagi.';

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const hasUniqueIds = (items) => items.every((item) => isRecord(item) && Number.isSafeInteger(item.id) && item.id > 0)
  && new Set(items.map((item) => item.id)).size === items.length;
const optionalRecords = (list) => list == null || (Array.isArray(list) && list.every(isRecord));
const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;
const validCollections = ({ bikes, transactions, rentalRates, systemSettings }) => (
  Array.isArray(bikes) && hasUniqueIds(bikes) && bikes.every((bike) => (
    typeof bike.number === 'string' && bike.number.trim() && typeof bike.type === 'string'
    && optionalRecords(bike.rateHistory) && (bike.rateHistory ?? []).every((event) => isRecord(event.next))
  ))
  && Array.isArray(transactions) && hasUniqueIds(transactions) && transactions.every((transaction) => (
    isDate(transaction.date)
    && (transaction.returnInspection == null || (isRecord(transaction.returnInspection)
      && typeof transaction.returnInspection.note === 'string'
      && Number.isSafeInteger(transaction.returnInspection.fee) && transaction.returnInspection.fee >= 0
      && typeof transaction.returnInspection.repair === 'boolean'))
    && ['pendapatan', 'pengeluaran'].includes(transaction.type)
    && transaction.amount != null && transaction.amount !== '' && Number.isFinite(Number(transaction.amount))
    && ['switchHistory', 'extensionHistory', 'payments', 'adjustments'].every((field) => optionalRecords(transaction[field]))
    && (transaction.payments ?? []).every((payment) => isDate(payment.date))
    && [...(transaction.extensionHistory ?? []), ...(transaction.adjustments ?? [])].every((event) => event.date == null || isDate(event.date))
  ))
  && isRecord(rentalRates) && Object.values(rentalRates).every(isRecord)
  && isRecord(systemSettings)
);

export const makeDemoData = () => ({
  bikes: initialBikes, transactions: initialTransactions, rentalRates: initialRentalRates,
  systemSettings: initialSystemSettings, demo: true,
});

const normalizeCollections = (state) => {
  const transactions = state.transactions.map(normalizeTransaction);
  for (const transaction of transactions) {
    if (transaction.category !== 'rental') continue;
    getRentalFinancials(transaction);
    if (transaction.rentalTimeZone) new Intl.DateTimeFormat('id-ID', { timeZone: transaction.rentalTimeZone });
  }
  return { ...state, bikes: state.bikes.map(normalizeBike), transactions, systemSettings: normalizeSystemSettings(state.systemSettings) };
};

const parseSnapshot = (payload) => {
  if (!isRecord(payload) || (payload.schemaVersion != null
    && (!Number.isInteger(payload.schemaVersion) || payload.schemaVersion < 1 || payload.schemaVersion > BACKUP_VERSION))) {
    throw new Error('Versi backup tidak didukung.');
  }
  if (payload.schemaVersion === BACKUP_VERSION && (!isRecord(payload.systemSettings)
    || !['reservations', 'closings', 'archived', 'activity'].every(field => Array.isArray(payload[field])))) {
    throw new Error('Backup versi 8 tidak lengkap. Periksa reservasi, kas, arsip, aktivitas dan pengaturan.');
  }
  const data = { ...payload, systemSettings: payload.systemSettings ?? initialSystemSettings };
  if (!validCollections(data)) throw new Error('Backup berisi data tidak valid atau ID duplikat.');
  const reservations = data.reservations ?? [];
  const closings = data.closings ?? [];
  if (!Array.isArray(reservations) || reservations.some(r => !isRecord(r) || typeof r.id !== 'string'
    || !r.id || !data.bikes.some(b => b.id === r.bikeId) || typeof r.name !== 'string' || !r.name.trim()
    || typeof r.contact !== 'string' || !isValidTimestamp(r.startedAt) || !isValidTimestamp(r.dueAt) || !(Date.parse(r.startedAt) < Date.parse(r.dueAt))
    || !(r.durationDays === 0.5 || (Number.isSafeInteger(r.durationDays) && r.durationDays > 0)))
    || new Set(reservations.map(r => r.id)).size !== reservations.length) throw new Error('Reservasi tidak valid.');
  const active = new Map();
  for (const raw of data.transactions) {
    const rental = normalizeTransaction(raw);
    if (rental.category !== 'rental' || isRentalClosed(rental)) continue;
    const id = Number(rental.bikeId);
    if (!active.has(id)) active.set(id, []);
    active.get(id).push(rental);
  }
  const lastEnd = new Map();
  for (const r of [...reservations].sort((a,b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    if (lastEnd.get(r.bikeId) > Date.parse(r.startedAt)) throw new Error('Jadwal reservasi bertabrakan.');
    for (const rental of active.get(r.bikeId) || []) {
      const start = Date.parse(rental.startedAt);
      const end = Date.parse(rental.dueAt);
      if (!isValidTimestamp(rental.dueAt) || (Number.isFinite(start) && end <= start)
        || (end > Date.parse(r.startedAt) && (!isValidTimestamp(rental.startedAt) || start < Date.parse(r.dueAt)))) {
        throw new Error('Reservasi bertabrakan dengan rental aktif atau waktu kembali belum pasti.');
      }
    }
    lastEnd.set(r.bikeId, Date.parse(r.dueAt));
  }
  if (!Array.isArray(closings) || closings.some(c => !isRecord(c) || !isDate(c.date) || typeof c.note !== 'string'
    || ![c.opening,c.adjustment,c.counted,c.movement].every(Number.isSafeInteger)
    || c.opening < 0 || c.counted < 0)) throw new Error('Data kas tidak valid.');
  const archived = data.archived ?? [];
  if (!Array.isArray(archived) || archived.some(entry => !isRecord(entry) || !Number.isFinite(Date.parse(entry.archivedAt)))
    || !validCollections({ ...data, transactions: [...data.transactions, ...archived.map(entry => entry.transaction)] })) {
    throw new Error('Arsip transaksi tidak valid atau ID duplikat.');
  }
  try {
    const normalized = normalizeCollections({ ...data, transactions: archived.map(entry => entry.transaction) });
    return normalizeCollections({
      reservations, closings,
      archived: archived.map(({ archivedAt }, index) => ({ archivedAt, transaction: normalized.transactions[index] })),
      bikes: data.bikes, transactions: data.transactions, rentalRates: data.rentalRates,
      systemSettings: data.systemSettings, demo: data.demo === true,
    });
  } catch {
    throw new Error('Backup berisi nominal, riwayat, atau zona waktu rental yang tidak valid.');
  }
};

export const parseBackup = (payload) => {
  const snapshot = parseSnapshot(payload);
  const activity = payload.activity ?? [];
  if (!Array.isArray(activity) || activity.length > 100 || activity.some(item => !isRecord(item)
    || typeof item.label !== 'string' || item.label.length > 150 || !Number.isSafeInteger(item.revision)
    || typeof item.at !== 'string' || !Number.isFinite(Date.parse(item.at)))) throw new Error('Riwayat aktivitas tidak valid.');
  const history = payload.history ?? [];
  if (!Array.isArray(history) || history.length > 5) throw new Error('Riwayat backup tidak valid.');
  return { ...snapshot, activity, history: history.map(entry => {
    if (!isRecord(entry) || !Number.isFinite(Date.parse(entry.savedAt)) || !Number.isSafeInteger(entry.revision)
      || entry.revision < 0 || entry.snapshot?.history != null) throw new Error('Versi backup tidak valid.');
    return { savedAt: entry.savedAt, revision: entry.revision, snapshot: parseSnapshot(entry.snapshot) };
  }) };
};

// Read old keys only when the snapshot has no corresponding field.
export const readOperations = () => {
  try {
    const raw = window.localStorage.getItem(OPERATIONS_KEY);
    const state = raw === null ? { schemaVersion: 1, revision: 0 } : JSON.parse(raw);
    if (!isRecord(state) || state.schemaVersion !== 1 || !Number.isSafeInteger(state.revision) || state.revision < 0
      || (raw !== null && (!Array.isArray(state.bikes) || !Array.isArray(state.transactions)))) throw new Error();
    const defaults = { rentalRates: initialRentalRates, systemSettings: initialSystemSettings };
    let hasStoredData = raw !== null;
    for (const [field, key] of Object.entries(LEGACY_KEYS)) {
      if (Object.hasOwn(state, field)) continue;
      const legacy = window.localStorage.getItem(key);
      hasStoredData ||= legacy !== null;
      state[field] = legacy === null ? defaults[field] : JSON.parse(legacy);
    }
    if (!hasStoredData) return normalizeCollections({ ...state, ...makeDemoData() });
    if (!validCollections(state)) throw new Error();
    return { ...state, ...parseBackup(state) };
  } catch {
    throw new Error(STORAGE_READ_ERROR);
  }
};

export const updateOperations = async (update, { requireLock = false, actionName = 'Ganti Unit', expectedRevision } = {}) => {
  const prepare = (current) => {
    if (expectedRevision != null && current.revision !== expectedRevision) {
      throw new Error('Data berubah sejak pratinjau dibuka. Buka kembali dan unduh backup terbaru.');
    }
    const next = update(current);
    if (!validCollections(next)) throw new Error('Data operasional tidak valid.');
    const { result, ...data } = next;
    const snapshot = { ...data, schemaVersion: 1, revision: current.revision + 1 };
    return { snapshot, result: result || { success: true } };
  };
  const save = (snapshot) => {
    try {
      window.localStorage.setItem(OPERATIONS_KEY, JSON.stringify(snapshot));
    } catch {
      throw new Error(STORAGE_WRITE_ERROR);
    }
  };
  if (navigator.locks?.request) {
    return navigator.locks.request(OPERATIONS_KEY, () => withRevisionFence(readOperations, prepare, save));
  }
  if (requireLock) throw new Error(`${actionName} memerlukan browser dengan penguncian data. Gunakan Chrome terbaru melalui HTTPS atau localhost.`);
  const prepared = prepare(readOperations());
  save(prepared.snapshot);
  return prepared;
};
