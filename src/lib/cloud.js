import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react';
import { authUrl } from './authUrl.js';

export const auth = createAuthClient(authUrl, { adapter: BetterAuthReactAdapter() });

export async function requestOperations(userId, snapshot) {
  const { data } = await auth.token();
  if (!data?.token) throw new Error('Sesi berakhir. Masuk kembali.');
  const endpoint = import.meta.env.PROD
    ? 'https://br-noisy-king-bi7foyk9-rental.compute.c-5.ap-southeast-1.aws.neon.tech/api/operations'
    : '/api/operations';
  const response = await fetch(endpoint, {
    method: snapshot ? 'PUT' : 'GET',
    headers: {
      Authorization: 'Bearer ' + data.token,
      'X-User-Id': userId,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(snapshot),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 409) {
    throw Object.assign(new Error('Data sudah berubah di perangkat lain. Periksa kembali sebelum mencoba lagi.'), { status: 409 });
  }
  if ([401, 403].includes(response.status)) throw new Error('Akses ditolak. Masuk kembali dengan akun terverifikasi.');
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Koneksi ke server gagal. Muat ulang untuk memeriksa data terbaru.');
  }
  return response.json();
}
