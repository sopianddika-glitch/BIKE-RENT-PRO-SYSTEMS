import { initialSystemSettings } from '../data/seed.js';
import { formatRentalDateTime, getRentalTimeStatus } from '../lib/rentalDuration.js';

export default function RentalTimingInfo({ transaction, now = Date.now(), dueSoonHours = initialSystemSettings.dueSoonHours, compact = false }) {
  if (!transaction) return null;
  const status = getRentalTimeStatus(transaction, now, dueSoonHours);
  const tone = status.id === 'overdue' ? 'text-rose-700 bg-rose-50' : status.id === 'dueSoon' ? 'text-amber-800 bg-amber-50' : 'text-slate-700 bg-slate-50';
  if (compact) {
    return (
      <div className="mt-2 min-w-0 space-y-1 break-words text-[11px] font-semibold">
        <p className="font-black text-slate-800">Selesai: {formatRentalDateTime(transaction.dueAt, transaction.rentalTimeZone)}</p>
        <p className={`inline-block rounded px-2 py-1 ${tone}`}>{status.label}{status.text ? ` · ${status.text}` : ''}</p>
      </div>
    );
  }
  return (
    <div className="mt-3 grid min-w-0 grid-cols-1 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-[11px] font-semibold sm:grid-cols-2">
      <div><p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Mulai</p><p className="mt-0.5 text-slate-700">{formatRentalDateTime(transaction.startedAt, transaction.rentalTimeZone)}</p></div>
      <div><p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Selesai</p><p className="mt-0.5 font-black text-slate-900">{formatRentalDateTime(transaction.dueAt, transaction.rentalTimeZone)}</p></div>
      <p className={`sm:col-span-2 inline-flex w-fit items-center rounded-md px-2.5 py-1.5 font-black ${tone}`}>{status.label}{status.text ? ` · ${status.text}` : ''}</p>
    </div>
  );
}
