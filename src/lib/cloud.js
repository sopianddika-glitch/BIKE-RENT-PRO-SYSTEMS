import { BACKUP_VERSION, backupDocument } from './operations.js';
import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react';
import { authUrl } from './authUrl.js';

export const auth = createAuthClient(authUrl, { adapter: BetterAuthReactAdapter() });

export async function requestOperations(userId, snapshot, owner, since) {
  const { data, error } = await auth.token();
  if (error && error.status !== 401) throw new Error('Sesi belum dapat diperiksa. Periksa koneksi lalu coba lagi.');
  if (!data?.token) throw Object.assign(new Error('Sesi berakhir. Masuk kembali.'), { status: 401 });
  const endpoint = import.meta.env.PROD
    ? 'https://br-noisy-king-bi7foyk9-rental.compute.c-5.ap-southeast-1.aws.neon.tech/api/operations'
    : '/api/operations';
  const url = owner ? endpoint + '?staffFor=' + encodeURIComponent(owner) : Number.isSafeInteger(since) ? endpoint + '?since=' + since : endpoint;
  const response = await fetch(url, {
    method: snapshot ? 'PUT' : 'GET',
    headers: {
      Authorization: 'Bearer ' + data.token,
      'X-User-Id': userId,
      'Content-Type': 'application/json',
    },
    body: snapshot ? JSON.stringify({ ...backupDocument(snapshot), revision: snapshot.revision,
      history: snapshot.history ?? [], staff: snapshot.staff ?? [] }) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 426) throw new Error('Versi aplikasi sudah lama. Muat ulang sebelum menyimpan.');
  if (response.status === 413) throw new Error('Ukuran data melebihi batas server. Unduh backup sebelum melanjutkan.');
  if (response.status === 400 && snapshot) throw new Error('Data ditolak. Periksa jadwal dan kompatibilitas API versi ' + BACKUP_VERSION + '.');
  if (response.status === 204 && Number.isSafeInteger(since)) return { unchanged: true };
  if (response.status === 401) throw Object.assign(new Error('Sesi berakhir. Masuk kembali.'), { status: 401 });
  if (response.status === 409) {
    throw Object.assign(new Error('Data sudah berubah di perangkat lain. Periksa kembali sebelum mencoba lagi.'), { status: 409 });
  }
  if (response.status === 403) throw new Error('Akses ditolak. Masuk kembali dengan akun terverifikasi.');
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Koneksi ke server gagal. Muat ulang untuk memeriksa data terbaru.');
  }
  return response.json();
}
