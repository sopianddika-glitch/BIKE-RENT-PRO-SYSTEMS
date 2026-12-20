import { useState } from 'react';
import { Cloud, Download, LogOut, Monitor, ShieldCheck, UserRound } from 'lucide-react';
import { auth } from '../lib/cloud.js';

const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold disabled:opacity-50';

export default function AccountSettings({ user, logout, onExport }) {
  const guest = user.id === 'guest';
  const [name, setName] = useState(user.name || '');
  const [saved, setSaved] = useState(user.name || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const StorageIcon = guest ? Monitor : Cloud;

  async function saveName(event) {
    event.preventDefault();
    const next = name.trim();
    if (!next || busy || next === saved) return;
    setBusy(true);
    try {
      const { error } = await auth.updateUser({ name: next });
      if (error) throw new Error();
      setSaved(next);
      setName(next);
      setMessage('Nama tampilan tersimpan.');
    } catch {
      setMessage('Nama belum tersimpan. Periksa koneksi dan coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 bg-slate-950 p-5 text-white">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-cyan-800 text-xl font-black">
          {saved ? Array.from(saved)[0].toUpperCase() : <UserRound />}
        </span>
        <div className="min-w-0">
          <h2 className="break-words text-lg font-black">{guest ? 'Sesi tamu' : saved || 'Akun saya'}</h2>
          {!guest && <p className="break-all text-sm text-slate-200">{user.email}</p>}
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {!guest && (
          <form onSubmit={saveName} className="space-y-3 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <ShieldCheck size={16} className="text-cyan-700" />
              {user.emailVerified ? 'Email terverifikasi' : 'Email belum terverifikasi'}
            </div>
            <label htmlFor="profile-name" className="block text-sm font-bold">Nama tampilan</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id="profile-name" autoComplete="name" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base"
                required maxLength={80} disabled={busy} value={name} onChange={event => {
                  setName(event.target.value);
                  setMessage('');
                }} />
              <button disabled={busy || !name.trim() || name.trim() === saved} className={`${action} bg-cyan-700 text-white`}>
                {busy ? 'Menyimpan…' : 'Simpan nama'}
              </button>
            </div>
            <p className="text-xs text-slate-600" role="status">{message || 'Nama ini digunakan untuk profil pribadi. Nama usaha diatur di Bisnis & Workflow.'}</p>
          </form>
        )}
        <div className="space-y-3 p-5">
          <h3 className="flex items-center gap-2 text-sm font-black"><StorageIcon size={18} className="text-cyan-700" />
            {guest ? 'Penyimpanan sementara' : 'Penyimpanan akun'}
          </h3>
          <p className="text-sm leading-6 text-slate-600">{guest
            ? 'Data di tab ini akan terhapus saat Anda keluar atau menutup tab. Unduh cadangan agar bisa diimpor setelah masuk dengan akun.'
            : 'Data rental tersimpan di Neon. Masuk dengan akun yang sama untuk membukanya di perangkat lain.'}</p>
          <button type="button" onClick={() => onExport()} className={`${action} bg-cyan-50 text-cyan-800 hover:bg-cyan-100`}>
            <Download size={16} /> Unduh cadangan
          </button>
        </div>
        <div className="p-5">
          <button type="button" disabled={busy} onClick={logout} className={`${action} border border-rose-200 text-rose-700 hover:bg-rose-50`}>
            <LogOut size={16} /> {guest ? 'Akhiri sesi tamu' : 'Keluar dari akun'}
          </button>
        </div>
      </div>
    </section>
  );
}
