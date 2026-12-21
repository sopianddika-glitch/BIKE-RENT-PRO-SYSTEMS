import { useCallback, useEffect, useRef, useState } from 'react';
import { requestOperations } from './cloud.js';
import { withHistory } from './recovery.js';
import { saveGuest } from './guest.js';

export default function useOperations(userId, initial) {
  const [snapshot, setSnapshot] = useState(initial);
  const latest = useRef(initial);
  const exported = useRef(null);
  const writes = useRef(Promise.resolve());
  const [storageError, setError] = useState('');
  const guest = userId === 'guest';
  const [online, setOnline] = useState(navigator.onLine);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [expired, setExpired] = useState(false);
  const [lastSync, setLastSync] = useState(Date.now);
  const reading = useRef(false);
  const generation = useRef(0);
  const fail = useCallback(error => {
    setExpired(error.status === 401);
    setError(error.name === 'TimeoutError' ? 'Waktu koneksi habis. Sinkronkan dan periksa data sebelum mengulangi transaksi.' : error.message);
  }, []);
  const accept = useCallback((next) => {
    if (!next?.unchanged && !Number.isSafeInteger(next?.revision)) throw new Error('Data akun tidak tersedia. Muat ulang untuk memeriksa akun.');
    setExpired(false);
    setLastSync(Date.now());
    if (next.revision > latest.current.revision) {
      latest.current = next;
      setSnapshot(next);
    }
    setError('');
  }, []);

  const refresh = useCallback(async () => {
    if (guest || reading.current || !navigator.onLine) return;
    const version = generation.current;
    reading.current = true;
    setChecking(true);
    try {
      const next = await requestOperations(userId, undefined, undefined, latest.current.revision);
      if (version === generation.current) accept(next);
    } catch (error) {
      if (version === generation.current) fail(error);
    } finally {
      reading.current = false;
      setChecking(false);
    }
  }, [accept, fail, guest, userId]);

  useEffect(() => {
    if (guest) return;
    const reconnect = () => { setOnline(navigator.onLine); if (navigator.onLine) refresh(); };
    const visible = () => { if (!document.hidden && !expired) refresh(); };
    const timer = window.setInterval(visible, 60000);
    window.addEventListener('online', reconnect);
    window.addEventListener('offline', reconnect);
    window.addEventListener('focus', visible);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', reconnect);
      window.removeEventListener('offline', reconnect);
      window.removeEventListener('focus', visible);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [guest, refresh, expired]);

  const update = useCallback((updater, { expectedRevision, actionName, activity } = {}) => {
    function prepare(current) {
      if (expectedRevision != null && expectedRevision !== current.revision) {
        if (actionName === 'Arsip transaksi') throw new Error('Data berubah. Tutup dialog dan periksa kembali transaksi.');
        throw new Error('Data berubah sejak pratinjau dibuka. Buka kembali dan unduh backup terbaru.');
      }
      return updater(current);
    }

    // Apply edits from this tab in order, using the revision acknowledged by the server.
    const pending = writes.current.then(async () => {
      const current = latest.current;
      const { result, ...changes } = prepare(current);
      if (!guest && !navigator.onLine) throw new Error('Offline. Perubahan belum disimpan. Sambungkan kembali lalu periksa data.');
      const entry = { revision: current.revision + 1, at: new Date().toISOString(), label: activity || actionName || 'Perubahan data' };
      const data = withHistory(current, { ...changes, activity: [entry, ...(current.activity || [])].slice(0, 100) }, guest);
      if (!data.history.length) {
        if (exported.current !== current.revision) {
          throw new Error('Ruang backup otomatis tidak cukup. Unduh backup terbaru di Pengaturan → Data & Backup, lalu coba lagi.');
        }
        if (!window.confirm('Versi sebelumnya tidak muat di riwayat otomatis. Pastikan file backup terbaru sudah tersimpan. Lanjutkan tanpa riwayat otomatis?')) {
          throw new Error('Penyimpanan dibatalkan. Data sebelumnya tetap tersedia.');
        }
      }
      generation.current++;
      setSaving(true);
      try {
        const next = userId === 'guest'
          ? saveGuest(data, current.revision)
          : await requestOperations(userId, { ...data, revision: current.revision });
        accept(next);
        return result || { success: true };
      } catch (error) {
        if (error.status === 409) {
          const fresh = await requestOperations(userId).catch(err => { fail(err); throw err; });
          accept(fresh);
          // Surface a specific domain error without replaying the rejected write.
          prepare(fresh);
        }
        fail(error);
        throw error;
      } finally {
        generation.current++;
        setSaving(false);
      }
    });
    writes.current = pending.catch(() => {});
    return pending;
  }, [userId, accept, fail, guest]);

  return { ...snapshot, markExported: revision => { exported.current = revision; }, sync: { online, saving, checking, expired, lastSync, refresh }, storageError, readError: '', update };
}
