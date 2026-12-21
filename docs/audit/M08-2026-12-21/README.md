# M08 — Audit integrasi dan kesiapan produksi

21 Desember 2026 WITA · **NO-GO untuk rilis M01–M07**. Versi publik tetap berjalan. Tidak ada penulisan data Neon, commit, push, atau deploy.

## Identitas dan metode

- HEAD dan origin/main 90466dc6369600f99b1b75eacd48590791f643c8. Kandidat mencakup 25 berkas berubah atau belum dilacak sebelum laporan. Belum ada commit kandidat yang dapat dirilis ulang.
- origin/gh-pages 4cd4390f3e3428f31d3a58d5f5029922a6c07b01. [Halaman publik](https://sopianddika-glitch.github.io/BIKE-RENT-PRO-SYSTEMS/) HTTP 200. Blob Git JS publik index-D_bBcaG_.js cocok dengan cabang Pages, be067d26f1921a1e3e7fe9a54ee8dd481f1fdceb. Build lokal index-DwcJpCPR.js berbeda. Versi API terpasang belum diketahui.
- Salinan sumber terisolasi tanpa .env, Node 25.8.1, npm 11.11.0, npm ci --ignore-scripts, URL DB dummy, port 5198, reuseExistingServer false, 3 worker. [Playwright](playwright.txt) 256 lulus termasuk pengujian domain yang dijalankan di kedua profil. [API](api.txt) 6 lulus dengan identitas dan SQL simulasi. Total 262 lulus, 0 gagal, 0 dilewati. Angka ini tidak termasuk pemeriksaan manual berikut.
- Lint lulus di workspace dan salinan terisolasi setelah berkas bukti JS publik dikeluarkan dari cakupan. Build lulus dengan peringatan ukuran JS utama 555,91 kB dan ExcelJS 940,19 kB yang dimuat sesuai kebutuhan. [Hash aset](build.sha256). Preview lokal port 5199 pada /BIKE-RENT-PRO-SYSTEMS/ di Chrome dengan jaringan luar diblokir dan sesi anonim simulasi berhasil membuka Dashboard tamu dan mengunduh XLSX serta PDF tanpa galat halaman.
- Pemeriksaan baca saja berhasil untuk SELECT 1, empat kolom bike_operations dan status RLS aktif. Hal ini tidak membuktikan isolasi antaridentitas. API publik menjawab OPTIONS 204 untuk origin Pages dan GET tanpa autentikasi 401 dengan no-store.

## Tiga temuan penghambat

1. **Kompatibilitas backup dan API.** src/App.jsx mengekspor schemaVersion 7. Uji menggunakan parser git show HEAD:src/lib/operations.js dan parser kandidat dengan satu unit, satu reservasi, satu penutupan kas dan satu transaksi arsip. Parser lama menerima dokumen dan membuang ketiga koleksi tersebut. Kandidat mempertahankan masing-masing satu. server/api.js di HEAD juga memakai parser lama untuk mengganti snapshot penuh. Risiko jika klien baru bertemu API lama. Pada kandidat, field yang hilang juga dapat menjadi array kosong. Gunakan versi backup baru, tolak penulisan klien lama yang berpotensi merusak, dan uji kedua arah sebelum rilis.
2. **Benturan setelah impor.** parseBackup di src/lib/operations.js menerima rental aktif dan reservasi untuk unit 1 dengan interval identik 1–2 Januari 2027 UTC. Validasi memeriksa benturan antarreservasi saja. Tambahkan pemeriksaan lintas rental dan reservasi pada impor dan API, dengan uji batas waktu berdampingan.
3. **Dependensi runtime.** npm audit --omit=dev mencatat [8 paket](dependencies.csv), 2 tinggi, 6 sedang, 0 kritis. ExcelJS 4.4.0 membawa unzipper 0.10.14. Temuan langsung dan transitif bisa merujuk masalah yang sama. Fitur saat ini menulis XLSX. Keterjangkauan komponen bermasalah dalam bundle browser belum dibuktikan. Tinjau pembaruan atau pengganti dan ulangi audit serta ekspor sebelum rilis.

## Batas pemulihan dan validasi tersisa

- Simulasi dua keadaan sekitar 5,4 MB masing-masing menghasilkan nol versi di withHistory karena anggaran 9,9 MiB. Snapshot besar dapat tersimpan tanpa riwayat. Tambahkan pemberitahuan dan salinan terpisah. Lima versi merupakan batas atas. Aktivitas dan status akses tidak boleh dijadikan jaminan pemulihan independen.
- Empat skenario belum diuji langsung dengan akun dan data uji khusus pada lingkungan terpisah. (1) Login Google, OTP dan kedaluwarsa sesi. (2) Dua perangkat menulis revisi sama, satu konflik 409 dan tidak ada duplikasi. (3) Pemilik dan staf berbeda, pencabutan efektif pada permintaan berikut. (4) Pemulihan dari salinan terpisah dan simulasi rollback tanpa kehilangan data baru.
- Setelah perbaikan, bekukan kandidat termasuk berkas baru, ulang pengujian, verifikasi kontrak API kompatibel sebelum frontend, dan uji rollback di staging. Hindari mengembalikan parser lama terhadap snapshot baru. Keputusan rilis terpisah dari audit ini.
