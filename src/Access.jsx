import { useEffect, useState } from 'react';
import { Bike } from 'lucide-react';
import App from './App.jsx';
import { auth, requestOperations } from './lib/cloud.js';
import { readOperations, parseBackup } from './lib/operations.js';
import { guestKey } from './lib/guest.js';
import { initialRentalRates, initialSystemSettings } from './data/seed.js';

const primary = 'w-full rounded-lg bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50';

function Panel({ children }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-5">
      <section className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200 bg-white p-7 shadow-lg">
        <div className="flex items-center gap-3 text-lg font-black text-slate-950">
          <span className="rounded-lg bg-cyan-700 p-2 text-white"><Bike /></span> Bike Rent Pro
        </div>
        {children}
      </section>
    </main>
  );
}

async function logout() {
  await auth.signOut();
  window.location.replace(import.meta.env.BASE_URL);
}

function Workspace({ user }) {
  const [initial, setInitial] = useState();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    requestOperations(user.id).then(data => {
      if (active) setInitial(data);
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [user.id]);

  async function start(importLocal) {
    setBusy(true);
    try {
      const data = importLocal ? readOperations() : {
        bikes: [], transactions: [], rentalRates: initialRentalRates, systemSettings: initialSystemSettings,
      };
      if (importLocal && !data.revision && data.demo) throw new Error('Data lokal tidak ditemukan.');
      setInitial(await requestOperations(user.id, { ...data, revision: 0 }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (initial) return <App initial={initial} user={user} logout={logout} />;
  return (
    <Panel>
      <p className="break-all text-sm text-slate-600">{user.email}</p>
      {initial === null ? <>
        <h1 className="text-xl font-black">Siapkan data rental</h1>
        <p className="text-sm text-slate-600">Impor akan menyalin data rental dari browser ini ke akun di atas. Pastikan akun dan perangkat sesuai.</p>
        <button className={primary} disabled={busy} onClick={() => start(true)}>Impor data browser ke Neon</button>
        <button className="w-full font-bold text-cyan-800" disabled={busy} onClick={() => start(false)}>Mulai dengan data kosong</button>
      </> : !error && <p>Memuat data rental…</p>}
      {error && <p role="alert">{error} <button onClick={() => location.reload()}>Muat ulang</button></p>}
      <button onClick={logout}>Keluar</button>
    </Panel>
  );
}

export default function Access() {
  const [guest, setGuest] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(guestKey));
      return saved && { ...parseBackup(saved), revision: saved.revision };
    } catch {
      return null;
    }
  });
  const [error, setError] = useState('');

  function enterGuest() {
    try {
      const initial = {
        bikes: [], transactions: [], rentalRates: initialRentalRates,
        systemSettings: initialSystemSettings, revision: 0, demo: false,
      };
      sessionStorage.setItem(guestKey, JSON.stringify(initial));
      setGuest(initial);
    } catch {
      setError('Aktifkan penyimpanan browser untuk masuk sebagai tamu.');
    }
  }

  function leaveGuest() {
    if (!window.confirm('Keluar dan hapus data tamu di tab ini? Untuk menyimpan data, batalkan dan ekspor backup dari Pengaturan.')) return;
    sessionStorage.removeItem(guestKey);
    window.history.replaceState(null, '', location.pathname);
    setGuest(null);
  }

  if (guest) return <App user={{ id: 'guest', email: 'Tamu' }} initial={guest} logout={leaveGuest} />;
  return <Login enterGuest={enterGuest} guestError={error} />;
}

function Login({ enterGuest, guestError }) {
  const { data, isPending, error } = auth.useSession();
  const [failed, setFailed] = useState(false);
  async function login() {
    try {
      const result = await auth.signIn.social({ provider: 'google', callbackURL: location.origin + import.meta.env.BASE_URL });
      if (result.error) setFailed(true);
    } catch {
      setFailed(true);
    }
  }
  if (data?.user) return <Workspace key={data.user.id} user={data.user} />;
  return (
    <Panel>
      <h1 className="text-2xl font-black tracking-tight">Selamat datang</h1>
      <p className="text-sm leading-6 text-slate-600">Masuk dengan Google untuk menyimpan data rental dan membukanya di perangkat lain.</p>
      <button className={primary} disabled={isPending} onClick={login}>
        {isPending ? 'Memeriksa sesi…' : 'Masuk dengan Google'}
      </button>
      <div className="space-y-2">
        <button className="w-full rounded-lg border border-cyan-700 px-4 py-3 text-sm font-bold text-cyan-800 hover:bg-cyan-50" onClick={enterGuest}>Masuk sebagai tamu</button>
        <p className="text-xs leading-5 text-slate-600">Tanpa akun. Data tamu hanya tersedia di tab ini hingga Anda keluar atau menutup tab.</p>
      </div>
      {guestError && <p role="alert">{guestError}</p>}
      {(error || failed) && <p role="alert">Gagal terhubung. Coba masuk kembali.</p>}
    </Panel>
  );
}
