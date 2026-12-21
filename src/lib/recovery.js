import { isRentalClosed } from './rentalDuration.js';

export const isActiveRental = transaction => transaction?.category === 'rental' && !isRentalClosed(transaction);

export function nextTransactionId({ transactions, archived = [] }) {
  return [...transactions, ...archived.map(entry => entry.transaction)]
    .reduce((highest, transaction) => Math.max(highest, transaction.id), 0) + 1;
}

export function changeArchive(current, id, restoring, acknowledged) {
  const { transactions, archived = [] } = current;
  const transaction = restoring
    ? archived.find(entry => entry.transaction.id === id)?.transaction
    : transactions.find(item => item.id === id);
  if (!transaction) throw new Error('Transaksi tidak ditemukan. Periksa kembali data terbaru.');
  let bikes = current.bikes;
  if (isActiveRental(transaction)) {
    if (!acknowledged) throw new Error('Konfirmasikan perubahan status unit terlebih dahulu.');
    const bikeId = Number(transaction.bikeId);
    const bike = bikes.find(item => item.id === bikeId);
    const conflict = transactions.some(item => item.id !== id && isActiveRental(item) && Number(item.bikeId) === bikeId);
    if (!bike || conflict || bike.status !== (restoring ? 'tersedia' : 'disewa')
      || (transaction.bikeNumber && transaction.bikeNumber !== bike.number)) {
      throw new Error('Unit berubah atau tidak tersedia. Periksa armada dan rental aktif.');
    }
    bikes = bikes.map(item => item.id === bikeId ? { ...item, status: restoring ? 'disewa' : 'tersedia' } : item);
  }
  return {
    ...current, bikes,
    transactions: restoring ? [transaction, ...transactions] : transactions.filter(item => item.id !== id),
    archived: restoring ? archived.filter(entry => entry.transaction.id !== id)
      : [{ archivedAt: new Date().toISOString(), transaction }, ...archived],
  };
}

// Keep previous states flat. Reserve space for the current data within the API request limit.
export function withHistory(current, data, guest) {
  const { bikes, transactions, rentalRates, systemSettings, demo, archived = [], revision } = current;
  const snapshot = { reservations: current.reservations ?? [], closings: current.closings ?? [], bikes, transactions, rentalRates, systemSettings, demo, archived };
  const previous = { savedAt: new Date().toISOString(), revision, snapshot };
  const next = { ...data, staff: data.staff ?? current.staff ?? [], reservations: data.reservations ?? snapshot.reservations, closings: data.closings ?? snapshot.closings, archived: data.archived ?? archived, history: [] };
  const size = value => new Blob([JSON.stringify(value)]).size;
  let budget = (guest ? 2 : 9.9) * 1024 ** 2 - size(next);
  if (budget < 0) throw new Error('Data utama melebihi kapasitas penyimpanan. Perubahan dibatalkan. Unduh backup saat ini.');
  for (const entry of [previous, ...(current.history ?? [])].slice(0, 5)) {
    budget -= size(entry) + 1;
    if (budget < 0) break;
    next.history.push(entry);
  }
  return next;
}
