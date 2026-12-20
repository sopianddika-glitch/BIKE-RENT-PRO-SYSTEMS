import { formatCurrency } from '../lib/formatters.js';
import { formatRentalDuration } from '../lib/rentalDuration.js';

export default function BookingUnitPricing({ bike, quote, error, input = {}, editable = false, onChange }) {
  return <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs sm:p-4" data-testid={`booking-price-${bike.id}`}>
    <div className="grid gap-2 sm:grid-cols-[minmax(180px,1fr)_repeat(3,minmax(110px,auto))] sm:items-center">
      <div><p className="font-black text-slate-950">{bike.number} / {bike.type}</p>{quote ? <p className="mt-1 text-[11px] font-semibold text-slate-500">Durasi: {formatRentalDuration(quote.days)}</p> : null}</div>
      {quote ? <>
        <p><span className="block text-[10px] font-black uppercase text-slate-400">Rate</span><span className="mt-0.5 block font-black text-cyan-800">{formatCurrency(quote.rate)} / {quote.half ? '½ hari' : 'hari'}</span></p>
        <p><span className="block text-[10px] font-black uppercase text-slate-400">Modal</span><span className="mt-0.5 block font-black text-slate-700">{formatCurrency(quote.costAmount)}</span></p>
        <p className="text-sm font-black text-slate-950">{`Total Rental: ${formatCurrency(quote.totalCharge)}`}</p>
      </> : <p role="status" className="font-bold text-amber-800 sm:col-span-3">{error}</p>}
    </div>
    {editable ? <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
      <div><label htmlFor={`adjustment-${bike.id}`} className="mb-1 block font-bold">Penyesuaian {bike.number}</label><input id={`adjustment-${bike.id}`} type="number" step="1" value={input.adjustment ?? '0'} onChange={(event) => onChange('adjustment', event.target.value)} className="w-full rounded-md border border-slate-200 p-3" /><p className="mt-1 text-slate-500">Negatif untuk diskon; rate kontrak tetap.</p></div>
      <div><label htmlFor={`paid-${bike.id}`} className="mb-1 block font-bold">Pembayaran diterima {bike.number}</label><input id={`paid-${bike.id}`} type="number" min="0" step="1" value={input.initialPaid ?? '0'} onChange={(event) => onChange('initialPaid', event.target.value)} className="w-full rounded-md border border-slate-200 p-3" /><p className="mt-1 text-slate-500">Isi uang yang benar-benar diterima; 0 jika belum.</p></div>
      {Number(input.adjustment || 0) !== 0 ? <div className="sm:col-span-2"><label htmlFor={`adjust-note-${bike.id}`} className="mb-1 block font-bold">Alasan penyesuaian {bike.number}</label><input id={`adjust-note-${bike.id}`} value={input.adjustmentNote || ''} maxLength={1000} onChange={(event) => onChange('adjustmentNote', event.target.value)} className="w-full rounded-md border border-slate-200 p-3" /></div> : null}
    </div> : null}
  </div>;
}
