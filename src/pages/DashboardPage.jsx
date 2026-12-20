import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bike,
  Boxes,
  CircleDollarSign,
  Clock3,
  Gauge,
  RefreshCw,
  Search,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  WalletCards,
  Wrench,
} from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import { formatRentalDateTime, getRentalTimeStatus } from '../lib/rentalDuration.js';
import { formatCurrency, formatDate } from '../lib/formatters.js';

const statusRows = [
  { key: 'tersedia', label: 'Siap disewa', icon: Clock3, color: 'bg-emerald-500', text: 'text-emerald-700' },
  { key: 'disewa', label: 'Sedang disewa', icon: Bike, color: 'bg-cyan-500', text: 'text-cyan-700' },
  { key: 'bengkel', label: 'Dalam perbaikan', icon: Wrench, color: 'bg-amber-500', text: 'text-amber-700' },
  { key: 'hilang', label: 'Perlu ditangani', icon: ShieldAlert, color: 'bg-rose-500', text: 'text-rose-700' },
];

function Metric({ icon: Icon, label, value, meta, tone }) {
  const tones = {
    cyan: 'bg-cyan-50 text-cyan-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="min-w-0 bg-white p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold leading-4 text-slate-600">{label}</p>
          <p className="mt-1 [overflow-wrap:anywhere] text-xl font-black leading-tight text-slate-950 sm:text-2xl">{value}</p>
          <p className="mt-1 text-xs font-medium leading-4 text-slate-600">{meta}</p>
        </div>
        <div aria-hidden="true" className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-md sm:flex ${tones[tone]}`}>
          <Icon size={19} />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage({ now, dueSoonHours, stats, fleetOverview, systemSettings, dateFilter, recentTransactions, activeRentals, onNavigate, onStartRental, onReturnBike }) {
  const [stockSearch, setStockSearch] = useState('');
  const rentals = activeRentals.map((rental) => ({
    ...rental,
    timing: getRentalTimeStatus(rental.transaction, now, dueSoonHours),
  }));
  const overdue = rentals.filter(({ timing }) => timing.id === 'overdue').length;
  const dueSoon = rentals.filter(({ timing }) => timing.id === 'dueSoon').length;
  const totalBikes = fleetOverview.total;
  const stockWarning = stats.readyCount <= systemSettings.lowAvailabilityThreshold;
  const visibleStock = useMemo(() => {
    const query = stockSearch.trim().toLowerCase();
    return statusRows.map((status) => ({
      ...status,
      bikes: fleetOverview.byStatus[status.key].filter((bike) => !query || [bike.number, bike.type, bike.note].some((value) => String(value || '').toLowerCase().includes(query))),
    }));
  }, [fleetOverview, stockSearch]);

  return (
    <div className="space-y-4">
      <section aria-labelledby="daily-operations" className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950 text-white shadow-lg shadow-slate-950/10">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,42%)]">
          <div className="min-w-0 p-3 sm:px-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 id="daily-operations" className="text-sm font-black leading-5 text-white">Operasi Hari Ini</h2>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-4 ${stockWarning ? 'bg-amber-400/15 text-amber-200' : 'bg-emerald-400/15 text-emerald-200'}`}>
                {stockWarning ? 'Stok siap sewa menipis' : 'Ketersediaan aman'}
              </span>
            </div>
            <dl className="mt-2.5 grid grid-cols-[minmax(0,0.85fr)_minmax(0,0.9fr)_minmax(0,1.25fr)] gap-2 sm:gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-[11px] font-semibold leading-4 text-slate-300 sm:text-xs">unit siap disewa</dt>
                <dd className="order-first text-xl font-black tabular-nums leading-tight sm:text-2xl">{stats.readyCount}</dd>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-[11px] font-semibold leading-4 text-slate-300 sm:text-xs">sewa sedang aktif</dt>
                <dd className="order-first text-xl font-black tabular-nums leading-tight sm:text-2xl">{stats.disewa.length}</dd>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-[11px] font-semibold leading-4 text-slate-300 sm:text-xs">setoran belum selesai</dt>
                <dd className="order-first [overflow-wrap:anywhere] text-xl font-black tabular-nums leading-tight text-rose-300 sm:text-2xl">{formatCurrency(stats.setoranBelumDisetor)}</dd>
              </div>
            </dl>
          </div>
          <div className="grid grid-cols-3 items-stretch gap-1.5 border-t border-white/10 bg-white/[0.03] p-2 sm:gap-2 lg:items-center lg:border-l lg:border-t-0 lg:p-3">
            <button type="button" onClick={onStartRental} className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md bg-cyan-300 px-0.5 py-1 text-center text-[11px] font-extrabold leading-4 text-slate-950 transition hover:bg-cyan-200 sm:flex-row sm:gap-2 sm:px-2 sm:text-xs">
              <ArrowRight size={15} aria-hidden="true" className="shrink-0" /> Mulai Sewa
            </button>
            <button type="button" onClick={() => onNavigate('rental')} className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border border-white/15 px-0.5 py-1 text-center text-[11px] font-extrabold leading-4 transition hover:bg-white/10 sm:flex-row sm:gap-2 sm:px-2 sm:text-xs">
              <RefreshCw size={15} aria-hidden="true" className="shrink-0 text-emerald-300" /> Pengembalian
            </button>
            <button type="button" onClick={() => onNavigate('finance')} className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border border-white/15 px-0.5 py-1 text-center text-[11px] font-extrabold leading-4 transition hover:bg-white/10 sm:flex-row sm:gap-2 sm:px-2 sm:text-xs">
              <WalletCards size={15} aria-hidden="true" className="shrink-0 text-rose-300" /> Kelola Setoran
            </button>
          </div>
        </div>
      </section>

      {dateFilter}

      {systemSettings.dashboardShowFinance ? <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-2 gap-px bg-slate-200 lg:grid-cols-3">
          <Metric icon={TrendingUp} label="Pendapatan / Charges" value={formatCurrency(stats.pendapatan)} meta={`${stats.totalTransactions} transaksi`} tone="emerald" />
          <Metric icon={TrendingUp} label="Pembayaran Diterima" value={formatCurrency(stats.paymentsReceived)} meta="uang diterima pada periode" tone="emerald" />
          <Metric icon={WalletCards} label="Piutang Tercatat" value={formatCurrency(stats.balanceDue)} meta={<>saldo s.d. <time dateTime={stats.balanceThrough} className="whitespace-nowrap">{formatDate(stats.balanceThrough)}</time></>} tone="cyan" />
          <Metric icon={WalletCards} label="Setoran Rental" value={formatCurrency(stats.setoranBelumDisetor)} meta={`${stats.transaksiBelumDisetor} belum disetor`} tone="cyan" />
          <Metric icon={TrendingDown} label="Biaya Operasional" value={formatCurrency(stats.pengeluaranOperasional)} meta="di luar modal rental" tone="rose" />
          <Metric icon={CircleDollarSign} label="Laba Akrual" value={formatCurrency(stats.laba)} meta="tagihan dikurangi seluruh biaya" tone="slate" />
        </div>
      </section> : null}

      {systemSettings.dashboardShowFleet || systemSettings.dashboardShowActiveRentals ? <div className={`grid min-w-0 grid-cols-1 gap-5 ${systemSettings.dashboardShowFleet && systemSettings.dashboardShowActiveRentals ? 'xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]' : ''}`}>
        {systemSettings.dashboardShowFleet ? <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-black text-slate-950">Status Armada</h2>
              <p className="mt-1 text-xs font-semibold text-slate-500">{totalBikes} unit / {fleetOverview.availabilityRate}% siap / {fleetOverview.utilizationRate}% disewa</p>
            </div>
            <button type="button" onClick={() => onNavigate('fleet')} className="inline-flex items-center gap-1.5 text-xs font-black text-cyan-700 hover:text-cyan-900">
              Buka Unit <ArrowRight size={14} />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {statusRows.map(({ key, label, icon: Icon, color, text }) => {
              const count = stats[key].length;
              const percentage = totalBikes > 0 ? Math.round((count / totalBikes) * 100) : 0;

              return (
                <div key={key} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-5 py-4">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-md bg-slate-50 ${text}`}><Icon size={17} /></div>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-black text-slate-800">{label}</p>
                      <p className="text-[11px] font-bold text-slate-600">{percentage}%</p>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                  <p className="w-8 text-right text-xl font-black text-slate-950">{count}</p>
                </div>
              );
            })}
          </div>
        </section> : null}

        {systemSettings.dashboardShowActiveRentals ? <section aria-labelledby="active-rentals" className="min-w-0 self-start overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 id="active-rentals" className="text-sm font-bold text-slate-950">Penyewaan Aktif</h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{rentals.length} aktif</span>
            </div>
            <div className="flex flex-wrap gap-x-3 text-xs font-semibold">
              {overdue > 0 && <span className="text-rose-700">{overdue} terlambat</span>}
              {dueSoon > 0 && <span className="text-amber-800">{dueSoon} segera jatuh tempo</span>}
            </div>
          </header>
          {rentals.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {rentals.slice(0, 5).map(({ bike, transaction, timing }) => (
                <li key={bike.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="text-sm font-bold text-slate-950">{bike.number}</p>
                    <p className="text-xs leading-5 text-slate-600">{transaction?.customerName || bike.note || bike.type}</p>
                  </div>
                  <div className="col-start-1 text-xs leading-5 sm:col-start-2 sm:row-start-1">
                    <p className={timing.id === 'overdue' ? 'font-semibold text-rose-700' : timing.id === 'dueSoon' ? 'font-semibold text-amber-800' : 'text-slate-600'}>
                      {timing.text || timing.label}
                    </p>
                    {transaction?.dueAt && <p className="text-slate-500">Tenggat {formatRentalDateTime(transaction.dueAt, transaction.rentalTimeZone)}</p>}
                  </div>
                  <button type="button" onClick={() => onReturnBike(bike.id)} className="col-start-2 row-span-2 row-start-1 min-h-11 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 sm:col-start-3 sm:row-span-1">
                    Kembalikan
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5"><EmptyState icon={Bike} title="Tidak ada penyewaan aktif" /></div>
          )}
        </section> : null}
      </div> : null}

      {systemSettings.dashboardShowStock ? <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-black text-slate-950"><Boxes size={17} className="text-cyan-700" /> Direktori Nomor Unit</h2>
            <p className="mt-1 text-xs font-semibold text-slate-500">Semua nomor sepeda di stok, dikelompokkan menurut status real-time</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 text-[11px] font-black uppercase tracking-wide text-slate-700"><Gauge size={14} /> Utilisasi {fleetOverview.utilizationRate}%</span>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="search" value={stockSearch} onChange={(event) => setStockSearch(event.target.value)} aria-label="Cari nomor unit di dashboard" placeholder="Cari nomor atau tipe" className="w-full rounded-md border border-slate-200 py-2.5 pl-9 pr-3 text-xs font-bold outline-none focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 sm:w-56" />
            </div>
          </div>
        </div>
        <div className="grid gap-px bg-slate-200 sm:grid-cols-2 xl:grid-cols-4">
          {visibleStock.map(({ key, label, icon: Icon, text, bikes }) => (
            <div key={key} className="min-w-0 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div className={`flex items-center gap-2 text-xs font-black ${text}`}><Icon size={15} /> {label}</div>
                <span className="rounded bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-600">{bikes.length}</span>
              </div>
              {bikes.length ? <div className="mt-3 flex flex-wrap gap-2">
                {bikes.map((bike) => <button key={bike.id} type="button" onClick={() => onNavigate('fleet')} title={`${bike.number} / ${bike.type}${bike.note ? ` / ${bike.note}` : ''}`} className="min-w-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition hover:border-cyan-300 hover:bg-cyan-50"><span className="block text-xs font-black text-slate-900">{bike.number}</span><span className="mt-0.5 block max-w-28 truncate text-[11px] font-bold text-slate-500">{bike.type}</span></button>)}
              </div> : <p className="mt-3 text-xs font-semibold text-slate-400">Tidak ada unit</p>}
            </div>
          ))}
        </div>
        {fleetOverview.byType.length ? <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
          {fleetOverview.byType.map((type) => <span key={type.type} className="text-[11px] font-bold text-slate-600"><strong className="text-slate-900">{type.type}</strong> {type.total} unit / {type.tersedia} siap</span>)}
        </div> : null}
      </section> : null}

      {systemSettings.dashboardShowActivity ? <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-black text-slate-950">Aktivitas Terbaru</h2>
          <button type="button" onClick={() => onNavigate('finance')} className="text-xs font-black text-cyan-700">Lihat Audit</button>
        </div>
        {recentTransactions.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {recentTransactions.slice(0, 5).map((transaction) => (
              <div key={transaction.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
                <div className="min-w-0"><p className="[overflow-wrap:anywhere] text-sm font-black text-slate-800">{transaction.note}</p><p className="mt-1 text-xs font-semibold text-slate-500">{formatDate(transaction.date)}</p></div>
                {transaction.activityType === 'switch' ? <span className="text-xs font-black text-cyan-700">Ganti Unit</span> : <p className={`text-sm font-black ${transaction.type === 'pendapatan' || transaction.type === 'payment' ? 'text-emerald-700' : 'text-rose-700'}`}>{transaction.type === 'pendapatan' || transaction.type === 'payment' ? '+' : '-'} {formatCurrency(transaction.amount)}</p>}
                <span className="text-[11px] font-black uppercase tracking-wide text-slate-600">{transaction.category === 'rental' ? transaction.rentalCode || 'Sewa' : 'Manual'}</span>
              </div>
            ))}
          </div>
        ) : <div className="p-5"><EmptyState icon={CircleDollarSign} title="Belum ada aktivitas pada periode ini" /></div>}
      </section> : null}
    </div>
  );
}
