import { useState } from 'react';
import { auth } from './lib/cloud.js';

const labels = {
  login: 'Masuk', signup: 'Daftar', verify: 'Verifikasi email',
  forgot: 'Kirim kode pemulihan', reset: 'Simpan kata sandi baru',
};
const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base font-normal';
const link = 'text-sm font-bold text-cyan-800';

export default function EmailLogin() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const code = mode === 'verify' || mode === 'reset';

  function change(next, notice = '') {
    setMessage(notice);
    setMode(next);
  }

  async function submit(event) {
    event.preventDefault();
    const { name, password, otp, remember } = Object.fromEntries(new FormData(event.currentTarget));
    const address = email.trim();
    const actions = {
      login: () => auth.signIn.email({ email: address, password, rememberMe: Boolean(remember) }),
      signup: () => auth.signUp.email({ email: address, name: name.trim(), password }),
      verify: () => auth.emailOtp.verifyEmail({ email: address, otp }),
      forgot: () => auth.emailOtp.requestPasswordReset({ email: address }),
      reset: () => auth.emailOtp.resetPassword({ email: address, otp, password }),
    };
    setBusy(true);
    setMessage('');
    try {
      const result = await actions[mode]();
      if (result?.error) throw result.error;
      if (mode === 'signup') return change('verify');
      if (mode === 'forgot') return change('reset');
      if (mode === 'reset') return change('login', 'Kata sandi diperbarui. Silakan masuk.');
      if (mode === 'verify') change('login', 'Email terverifikasi. Silakan masuk.');
    } catch (error) {
      if (['EMAIL_NOT_VERIFIED', 'email_not_confirmed'].includes(error.code)) return change('verify');
      if (error.status === 429) return setMessage('Terlalu banyak percobaan. Tunggu sebentar.');
      if (!error.status || error.status >= 500) return setMessage('Koneksi gagal. Silakan coba lagi.');
      if (code) return setMessage('Periksa kode atau minta kode baru.');
      if (mode === 'login') return setMessage('Email atau kata sandi salah. Jika memakai Google, pilih Masuk dengan Google.');
      setMessage('Permintaan gagal. Periksa email atau coba masuk bila sudah terdaftar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="text-sm font-semibold text-slate-800">
      <fieldset disabled={busy} className="space-y-3" key={mode}>
        {['login', 'signup'].includes(mode) ? (
          <div className="flex rounded-lg bg-slate-100 p-1">
            {['login', 'signup'].map(item => (
              <button type="button" key={item} aria-pressed={mode === item} onClick={() => change(item)}
                className={`flex-1 rounded-md py-2 font-bold ${mode === item ? 'bg-white text-cyan-800 shadow-sm' : ''}`}>{labels[item]}</button>
            ))}
          </div>
        ) : <h1 className="text-lg font-black">{labels[mode]}</h1>}
        {mode === 'signup' && <label className="block">Nama<input className={input} name="name" autoComplete="name" required pattern=".*\S.*" /></label>}
        {code ? <>
          <p className="break-words">Periksa kode di kotak masuk atau spam {email}.</p>
          <label className="block">Kode verifikasi<input className={input} name="otp" inputMode="numeric" autoComplete="one-time-code" required /></label>
        </> : <label className="block">Email<input className={input} type="email" autoComplete="username" name="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>}
        {['login', 'signup', 'reset'].includes(mode) ? (
          <label className="block">{mode === 'login' ? 'Kata sandi' : 'Kata sandi baru (minimal 8 karakter)'}
            <input type="password" required minLength={8} maxLength={128} name="password" className={input} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </label>
        ) : null}
        {mode === 'login' && <div className="flex flex-wrap justify-between gap-2">
          <label><input type="checkbox" name="remember" defaultChecked /> Ingat saya</label>
          <button type="button" className={link} onClick={() => change('forgot')}>Lupa kata sandi?</button>
        </div>}
        {message && <p role="status">{message}</p>}
        <button className="w-full rounded-lg bg-slate-950 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Memproses…' : labels[mode]}</button>
        {!['login','signup'].includes(mode) && <button type="button" className={link} onClick={() => change('login')}>Kembali ke halaman masuk</button>}
      </fieldset>
    </form>
  );
}
