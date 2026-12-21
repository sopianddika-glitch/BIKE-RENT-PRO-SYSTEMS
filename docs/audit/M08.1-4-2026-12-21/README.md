# M08.1–M08.4 · 21 Desember 2026

**Lulus validasi lokal. Produksi ditahan.** Tidak ada login nyata, kueri Neon, perubahan skema, push atau deploy dalam pengujian ini.

| Tahap | Hasil verifikasi |
|---|---|
| M08.1 | Parser lama dari HEAD 90466dc menolak dokumen dan payload v8. Parser baru menerima data lama versi 1–7 yang valid. Handler simulasi menolak versi klien lama (426) dan koleksi tidak lengkap (400) tanpa penulisan SQL. |
| M08.2 | Validasi impor dan API menolak benturan dengan rental aktif. Pengujian selisih satu detik ditolak, batas waktu tepat diterima. |
| M08.3 | Dua audit npm melaporkan nol temuan. ExcelJS diganti dan runtime React dipisah. JS utama 412,82 kB ditambah React 143,06 kB. Tidak ada chunk di atas 500 kB. Rollup masih menghapus anotasi komentar Zod. |
| M08.4 | Simulasi data besar memicu syarat ekspor dan konfirmasi. Penolakan mempertahankan revisi. Setelah satu perubahan, revisi berikutnya perlu backup baru jika riwayat tetap tidak muat. File di perangkat perlu diperiksa pengguna karena browser hanya mengonfirmasi inisiasi unduhan ke aplikasi. |

Salinan terisolasi menggunakan npm ci --ignore-scripts, tanpa berkas .env, database dummy, Chrome desktop dan profil Pixel 7, port 5198. [Playwright](playwright.txt) 262 kasus utama ditambah dua kasus kontrak HTTP. [API](api.txt) delapan kasus dengan identitas dan SQL simulasi. Total 272 lulus, nol gagal, nol dilewati. Lint, git diff --check dan [build](build.txt) lulus. Preview build pada jalur GitHub Pages lokal dengan jaringan keluar diblokir membuka dashboard tamu. Arsip XLSX lolos pemeriksaan ZIP dan XML untuk empat lembar. Unduhan PDF memiliki header PDF.

Bukti dependensi tersedia untuk [runtime](runtime-audit.json) dan [semua paket](full-audit.json). Audit paket tidak membuktikan keamanan keseluruhan sistem.

M08.5 dan M08.6 masih tertunda. Pada uji integrasi berikutnya verifikasi login, konkurensi, pencabutan akses dan pemulihan dari file eksternal. Uji transisi klien dan API secara terkoordinasi karena penulisan versi silang sengaja ditolak. Jangan gunakan parser lama untuk rollback snapshot baru.
