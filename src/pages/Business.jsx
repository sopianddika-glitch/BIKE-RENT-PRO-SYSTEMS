import { useState, useMemo } from 'react';
import { report, reserve, service, cashMovement, overlap } from '../lib/business.js';
import { createRentalTiming, toDateTimeInput } from '../lib/rentalDuration.js';
import { isActiveRental } from '../lib/recovery.js';
import { formatCurrency as rupiah } from '../lib/formatters.js';
import { exportReport } from '../lib/exportReport.js';
import { requestOperations } from '../lib/cloud.js';

const field = 'block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium';
const button = 'rounded-lg bg-cyan-800 px-4 py-3 text-xs font-bold text-white disabled:opacity-50';
const row = 'mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3';
const grid = 'mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3';
const time = iso => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function Panel({ title, children }) {
  return <section className="mt-5 min-w-0 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700 shadow-sm sm:p-5">
    <h2 className="mb-2 text-base font-black text-slate-950">{title}</h2>{children}
  </section>;
}
function Input({ label, ...props }) {
  return <label className="min-w-0 text-xs font-bold">{label}<input className={field} required {...props} /></label>;
}
function SelectUnit({ bikes, ...props }) {
  return <label className="text-xs font-bold">Unit sepeda<select required name="bikeId" className={field} {...props}>
    <option value="">Pilih unit</option>{bikes.map(b => <option key={b.id} value={b.id}>{b.number} · {b.type}</option>)}
  </select></label>;
}
function Metrics({ items }) {
  return <div className={grid}>{items.map(([title,value]) => <div key={title} className="rounded-lg bg-slate-50 p-4">
    <div className="text-xs font-semibold text-slate-500">{title}</div><strong className="break-words text-lg text-slate-950">{value}</strong>
  </div>)}</div>;
}

function Schedule({ state, save, start, today }) {
  const [date, setDate] = useState(today);
  const [bikeId, setBike] = useState('');
  const [selected, setSelected] = useState(today);
  const bookings = [...(state.reservations || [])].sort((a,b) => a.startedAt.localeCompare(b.startedAt));
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = new Date(date + 'T00:00:00');
    day.setDate(day.getDate() + i);
    const next = new Date(day);
    next.setDate(day.getDate()+1);
    const period = { startedAt: day.toISOString(), dueAt: next.toISOString() };
    const available = state.bikes.filter(b => ['disewa','tersedia'].includes(b.status)
      && (!bikeId || b.id === Number(bikeId))
      && !bookings.some(r => r.bikeId === b.id && overlap(r,period))
      && !state.transactions.some(t => isActiveRental(t) && Number(t.bikeId) === b.id && (!t.dueAt || Date.parse(t.dueAt) > day.getTime() || Date.parse(t.dueAt) < Date.now()))
      && (b.status !== 'disewa' || state.transactions.some(t => isActiveRental(t) && Number(t.bikeId) === b.id)));
    return { day, key: toDateTimeInput(day.toISOString()).slice(0,10), available };
  });
  return <Panel title="Reservasi & kalender ketersediaan">
    <p>Jumlah unit bebas sepanjang hari berdasarkan jadwal. Memproses reservasi menjadi sewa aktif langsung mengubah status unit menjadi Disewa. Pilih tanggal untuk mengisi reservasi. Jam mengikuti perangkat.</p>
    <div className={grid}><Input label="Awal kalender" type="date" min={today} value={date} onChange={e => { if (e.target.value >= today) setDate(e.target.value); }} /></div>
    <div className="my-4 grid grid-cols-4 gap-1 sm:grid-cols-7">{days.map(({ day, key, available }) =>
      <button key={key} type="button" aria-pressed={key===selected} onClick={() => setSelected(key)}
        className={'rounded-lg px-1 py-2 text-xs ' + (key===selected ? 'bg-cyan-800 text-white' : 'bg-slate-50')}>
        {day.toLocaleDateString('id-ID',{day:'numeric',month:'short'})}<strong className="block">{available.length} bebas</strong>
      </button>)}</div>
    <p className="break-words">Bebas seharian · {days.find(d => d.key===selected)?.available.map(b => b.number).join(', ') || '—'}</p>
    <form className={grid} onSubmit={e => {
      e.preventDefault();
      const form = Object.fromEntries(new FormData(e.currentTarget));
      const id = crypto.randomUUID();
      save(s => reserve(s, { id, name: form.name.trim(), contact: form.contact.trim(), bikeId: Number(form.bikeId), ...createRentalTiming(form, s.systemSettings.maxRentalDays) }), 'Reservasi tersimpan.');
    }}>
      <SelectUnit bikes={state.bikes} value={bikeId} onChange={e => setBike(e.target.value)} />
      <Input label="Nama pemesan" name="name" maxLength={100} />
      <Input label="Telepon pemesan" name="contact" maxLength={100} required={false}/>
      <Input label="Tanggal reservasi" name="date" type="date" min={today} value={selected} onChange={e => setSelected(e.target.value)} />
      <Input label="Jam pengambilan" name="startTime" type="time" defaultValue="09:00" />
      <Input label="Durasi reservasi (hari)" name="durationDays" type="number" min="0.5" step="0.5" defaultValue="1" />
      <button className={button}>Simpan reservasi</button>
    </form>
    {bookings.map(r => <div key={r.id} className={row}>
      <div className="min-w-0 break-words"><strong>{state.bikes.find(b=>b.id===r.bikeId)?.number} · {r.name}</strong>
        <p>{time(r.startedAt)} – {time(r.dueAt)}</p></div>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={()=>start(r)}>Proses sewa</button>
        <button className="p-2 text-rose-700" onClick={()=>{ if (window.confirm('Batalkan reservasi ' + r.name + '?')) save(s=>({...s,reservations:s.reservations.filter(x=>x.id!==r.id)}),'Reservasi dibatalkan.'); }}>Batalkan</button></div>
    </div>)}
  </Panel>;
}

function Customers({ customers }) {
  const [query,setQuery] = useState('');
  return <Panel title="Pelanggan & riwayat rental">
    <p>Pesanan berulang dihitung berdasarkan kontak yang sama. Tanpa kontak, setiap pesanan dihitung terpisah.</p>
    <Input label="Cari pelanggan atau telepon" type="search" required={false} value={query} onChange={e=>setQuery(e.target.value)} />
    {customers.filter(c=>(c.name+' '+c.contact).toLowerCase().includes(query.toLowerCase())).map(c=>
      <details className="mt-2 break-words border-t py-2" key={c.items[0].id}><summary className="cursor-pointer font-bold">{c.name} · {c.contact || 'Tanpa kontak'} · {c.orders.size} pesanan {c.orders.size>1 && '· Berulang'}</summary>
        {c.items.map(t=><p key={t.id}>{t.date} · {t.rentalCode} · {t.bikeNumber} · {isActiveRental(t)?'Aktif':'Ditutup'} {t.returnInspection?.note}</p>)}
      </details>)}
  </Panel>;
}

function Ledger({ state, today, save, data }) {
  const [date,setDate] = useState(today);
  const movement = cashMovement(state.transactions,date);
  return <>
    <Panel title="Rekonsiliasi kas harian">
      <p>Pembayaran rental dan transaksi manual termasuk servis dianggap tunai. Masukkan koreksi bersih untuk transfer, setoran dan pergerakan lain. Gunakan minus untuk kas keluar.</p>
      <p className="mt-2 font-bold">Arus tercatat {rupiah(movement)}</p>
      <form className={grid} onSubmit={e=>{
        e.preventDefault();
        const f=Object.fromEntries(new FormData(e.currentTarget));
        save(s=>{
          const item={date, opening:Number(f.opening), adjustment:Number(f.adjustment), counted:Number(f.counted), movement:cashMovement(s.transactions,date), note:f.note};
          return {...s, closings:[item,...(s.closings || [])]};
        },'Rekonsiliasi tersimpan.');
      }}>
        <Input label="Tanggal kas" type="date" max={today} value={date} onChange={e=>setDate(e.target.value)} />
        <Input label="Saldo awal" name="opening" type="number" min="0"/>
        <Input label="Koreksi bersih" name="adjustment" type="number" defaultValue="0"/>
        <Input label="Kas fisik" name="counted" type="number" min="0"/>
        <Input label="Catatan rekonsiliasi" name="note" required={false} maxLength={250}/>
        <button className={button}>Catat rekonsiliasi</button>
      </form>
      {(state.closings||[]).map((c,i)=>{
        const expected=c.opening+c.movement+c.adjustment;
        return <div key={i} className={row}><span>{c.date} · {c.note} · Ekspektasi {rupiah(expected)} · Fisik {rupiah(c.counted)}</span>
          <strong>Selisih {rupiah(c.counted-expected)}</strong>{cashMovement(state.transactions,c.date)!==c.movement && <span>Transaksi berubah, hitung ulang</span>}</div>;
      })}
    </Panel>
    <Panel title="Piutang pelanggan saat ini">
      {data.debts.length ? data.debts.map(([name,code,bike,amount],i)=><div key={i} className={row}><span>{name} · {code} · {bike}</span><strong>{typeof amount==='number'?rupiah(amount):amount}</strong></div>) : 'Tidak ada saldo tertunda.'}
    </Panel>
  </>;
}

export function StaffView({ user }) {
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  return <Panel title="Lihat jadwal sebagai staf">
    <form className={grid} onSubmit={async e=>{
      e.preventDefault();
      const owner = new FormData(e.currentTarget).get('owner').trim();
      setBusy(true);
      setResult(null);
      try {
        const data=await requestOperations(user.id,null,owner);
        if (data?.role!=='staff') throw new Error('Akses staf tidak tersedia.');
        setResult(data);
      } catch(err) { setResult({error:err.message}); } finally { setBusy(false); }
    }}>
      <Input label="ID usaha dari pemilik" name="owner" />
      <button disabled={busy} className={button}>Muat jadwal staf</button>
    </form>
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.bikes && <p>Hanya baca · Muat ulang jadwal untuk melihat perubahan.</p>}
    {result?.bikes?.map(b=><div key={b.number} className={row}>
      <strong>{b.number} · {b.status}</strong><div>{b.bookings.map((r,i)=><p key={i}>{time(r.startedAt)} – {time(r.dueAt)}</p>)}</div>
    </div>)}
  </Panel>;
}

function Team({ state, user, save }) {
  const staff=state.staff||[];
  return user.id==='guest' ? <Panel title="Hak akses">Masuk dengan akun terverifikasi untuk mengatur staf.</Panel> : <>
    <Panel title="Pemilik & staf">
      <p>Pemilik · {user.email} · Akses penuh</p>
      <p className="break-all">ID usaha · {user.id}</p>
      <p>Staf hanya melihat nomor, status unit, dan jadwal reservasi. Berikan ID usaha kepada staf yang telah Anda daftarkan. Tidak ada email otomatis.</p>
      <form className={grid} onSubmit={e=>{
        e.preventDefault();
        const email=new FormData(e.currentTarget).get('email').trim().toLowerCase();
        save(s=>{
          if (email===user.email?.toLowerCase() || staff.includes(email)) throw new Error('Email sudah terdaftar.');
          return {...s,staff:[...staff,email]};
        },'Akses staf ditambahkan.');
      }}>
        <Input label="Email staf" name="email" type="email" maxLength={254}/>
        <button className={button}>Beri akses baca</button>
      </form>
      {staff.map(email=><div key={email} className={row}>{email}
        <button className="font-bold text-rose-700" onClick={()=>save(s=>({...s,staff:staff.filter(x=>x!==email)}),'Akses dicabut.')}>Cabut akses</button>
      </div>)}
    </Panel><StaffView user={user}/>
  </>;
}

export default function Business({ page, state, user, range, today, commit, start }) {
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const { bikes, transactions } = state;
  const data=useMemo(()=>report({ bikes, transactions },range),[bikes,transactions,range]);
  const save=async (fn,message)=>{
    if (busy) return;
    setBusy(true);
    const result=await commit(fn,message,{expectedRevision:state.revision});
    setError(result.error||'');
    setBusy(false);
    return !result.error;
  };
  const download=async kind=>{
    setBusy(true);
    setError('');
    try { await exportReport(kind,data,range); } catch(err){ setError('Ekspor gagal. '+err.message); } finally { setBusy(false); }
  };
  return <div id="business" className="min-w-0 scroll-mt-24 break-words">
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    {page==='settings' && <Team {...{state,user,save}}/>}
    {page==='rental' && <><Schedule {...{state,save,start,today}}/><Customers customers={data.customers}/></>}
    {page==='fleet' && <Panel title="Servis & biaya perawatan">
      <form className={grid} onSubmit={async e=>{
        e.preventDefault();
        const form=e.currentTarget;
        const f=Object.fromEntries(new FormData(form));
        const saved=await save(s=>service(s,{...f,bikeId:Number(f.bikeId),amount:Number(f.amount)}),'Servis dan pengeluaran dicatat.');
        if (saved) form.reset();
      }}>
        <SelectUnit bikes={state.bikes}/>
        <Input label="Tanggal servis" name="date" type="date" max={today} defaultValue={today}/>
        <Input label="Pekerjaan servis" name="note" maxLength={250}/>
        <Input label="Biaya servis" name="amount" type="number" min="0"/>
        <button disabled={busy} className={button}>Catat servis</button>
      </form>
      {state.transactions.filter(t=>t.category==='service'||t.returnInspection).map(t=><div className={row} key={t.id}>
        <span>{t.returnInspection ? t.returnDate+' · '+t.bikeNumber+' · '+t.returnInspection.note : t.date+' · '+t.note}</span>
        <strong>{t.returnInspection?'Tagihan '+rupiah(t.returnInspection.fee):rupiah(t.amount)}</strong>
      </div>)}
    </Panel>}
    {['dashboard','finance','fleet'].includes(page) && <Panel title={page==='dashboard'?'Kinerja armada':page==='finance'?'Laporan laba rugi':'Profitabilitas unit'}>
      <p>{range.start} – {range.end} · Pendapatan berdasarkan tagihan. Laba setelah modal dan pengeluaran tercatat.</p>
      <Metrics items={[[ 'Utilisasi saat ini',data.utilization===null?'—':data.utilization+'%'],['Pendapatan',rupiah(data.revenue)],['Modal rental',rupiah(data.cost)],['Pengeluaran',rupiah(data.expense)],['Laba operasional',rupiah(data.profit)],['Piutang akhir periode',rupiah(data.outstanding.balanceDue)]]}/>
      {data.outstanding.unknownPaymentRentals>0 && <p>Piutang mengecualikan {data.outstanding.unknownPaymentRentals} rental dengan pembayaran belum terverifikasi.</p>}
      {data.prior && <p className="mt-4 rounded-lg bg-cyan-50 p-3 text-cyan-950">Dibanding {data.previous.start} – {data.previous.end} · Perubahan pendapatan {rupiah(data.revenue-data.prior.revenue)} · Perubahan laba {rupiah(data.profit-data.prior.profit)}</p>}
      <details open={page!=='fleet'} className="my-4"><summary className="cursor-pointer font-bold">Rincian pendapatan per unit</summary>
      <div className="my-4 overflow-auto"><table className="w-full whitespace-nowrap text-right text-xs">
        <thead><tr>{['Unit','Pendapatan','Modal','Biaya','Laba'].map(h=><th className="p-3" key={h}>{h}</th>)}</tr></thead>
        <tbody>{data.units.map((values,i)=><tr key={i} className="border-t">{values.map((v,j)=><td key={j} className="p-3">{j?rupiah(v):v}</td>)}</tr>)}</tbody>
      </table></div></details>
      <p className="text-xs">Tabel mengikuti katalog saat ini dan unit terakhir pada kontrak. Biaya umum tidak dialokasikan per unit. Ekspor juga memuat daftar pelanggan dan piutang saat ini.</p>
      <div className="mt-3 flex gap-3">{['Excel','PDF'].map(kind=><button className={button} key={kind} disabled={busy} onClick={()=>download(kind)}>Ekspor {kind}</button>)}</div>
    </Panel>}
    {page==='finance' && <Ledger {...{state,today,save,data}}/>}
  </div>;
}
