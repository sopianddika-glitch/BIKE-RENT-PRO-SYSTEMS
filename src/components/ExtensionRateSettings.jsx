import { ChevronDown } from 'lucide-react';

const fields = [
  ['extensionHalfDayPrice', 'Harga extend ½ Hari', '½ Hari · Harga'], ['extensionHalfDayCost', 'Modal extend ½ Hari', '½ Hari · Modal'],
  ['extensionDayPrice', 'Harga extend 1 Hari', '1 Hari · Harga'], ['extensionDayCost', 'Modal extend 1 Hari', '1 Hari · Modal'],
];

export default function ExtensionRateSettings({ bikeTypes, getRate, onRateChange }) {
  return (
    <details className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-slate-50">
        <span>Tarif Perpanjangan Rental Lama per Tipe</span>
        <ChevronDown size={17} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <p className="border-t border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500">Khusus kontrak lama tanpa tarif tersimpan.</p>
      <div className="overflow-x-auto"><table role="table" aria-label="Tarif perpanjangan rental lama" className="responsive-table w-full text-left"><thead role="rowgroup" className="bg-slate-50"><tr role="row"><th scope="col" role="columnheader" className="px-3 py-2 text-xs">Tipe</th>{fields.map(([field, , heading]) => <th scope="col" role="columnheader" key={field} className="px-3 py-2 text-xs">{heading}</th>)}</tr></thead><tbody role="rowgroup">{bikeTypes.map((type) => <tr role="row" key={type} className="border-t border-slate-100"><td role="cell" data-label="Tipe" className="px-3 py-2 text-xs font-black">{type}</td>{fields.map(([field, label]) => <td role="cell" data-label={label} key={field} className="px-3 py-2"><input type="number" min="0" step="1" value={getRate(type)[field] ?? ''} onChange={(event) => onRateChange(type, field, event.target.value)} aria-label={`${label} ${type}`} placeholder="—" className="w-full rounded-md border border-slate-200 px-2.5 py-2 text-xs font-bold" /></td>)}</tr>)}</tbody></table></div>
    </details>
  );
}
