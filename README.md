# BIKE RENT PRO SYSTEMS

Konsol operasional responsif untuk mengelola armada, penyewaan, pengembalian, audit keuangan, harga dinamis, dan setoran rental sepeda.

## Alur Operasional

1. Pilih **Mulai Sewa** dari Dashboard atau buka menu **Rental**.
2. Pilih satu atau beberapa unit sekaligus dari popup penyewaan cepat.
3. Isi identitas tamu, tanggal/jam mulai, dan durasi; tinjau waktu selesai otomatis serta harga per unit.
4. Tinjau rate × durasi, penyesuaian eksplisit jika ada, dan pembayaran yang benar-benar diterima lalu aktifkan penyewaan; semua status unit otomatis berubah menjadi **Disewa**.
5. Tandai modal transaksi sebagai **Disetor** pada halaman **Keuangan**.
6. Kembalikan unit satu per satu atau pilih **Kembalikan Semua** untuk satu pesanan.

Data akun terverifikasi disimpan di Neon. Mode tamu menggunakan `sessionStorage` dan berakhir saat keluar atau tab ditutup. Impor browser hanya menerima data non-demo dengan daftar armada dan transaksi lengkap, termasuk daftar kosong.

## Sinkronisasi dan sesi

Saat tab akun aktif, aplikasi memeriksa revisi setiap 60 detik, saat tab kembali terlihat, saat fokus kembali, dan saat koneksi pulih. Tekan status di header untuk memeriksa sekarang. Waktu yang terlihat adalah pemeriksaan atau penyimpanan terakhir yang berhasil. API mengembalikan HTTP 204 jika revisi belum berubah. Pemeriksaan tetap menggunakan koneksi dan kueri Neon.

Saat offline, penyimpanan akun ditolak. Tidak ada antrean otomatis. Setelah timeout atau kegagalan jaringan, sinkronkan dan periksa catatan sebelum mengulangi transaksi. Jika sesi habis, tekan status sesi dan masuk kembali. Mode tamu tetap lokal.

Di Pengaturan → Data & Backup, riwayat memuat hingga 100 perubahan sejak fitur diaktifkan. Setiap entri mencatat waktu perangkat, revisi dan tindakan. Entri dipertahankan saat memulihkan versi dan disertakan dalam ekspor. Riwayat ini berada di snapshot yang sama, dapat diubah melalui penyimpanan, dan tidak berfungsi sebagai log audit independen.

## Modul usaha

- **Dashboard** menampilkan proporsi unit berstatus Disewa terhadap seluruh katalog saat ini. Perbandingan pendapatan dan laba menggunakan rentang sebelumnya dengan jumlah hari yang sama. Laporan unit memakai unit terakhir pada kontrak, termasuk setelah ganti sepeda. Unit yang telah dihapus dan pengeluaran umum tetap masuk total usaha jika transaksinya ada.
- **Rental** menyediakan kalender 14 hari dengan tanggal awal yang dapat digeser. Angka menunjukkan unit yang bebas seharian. Pemeriksaan ketika menyimpan menggunakan jam tepat. Reservasi berakhir tepat saat reservasi berikutnya mulai diperbolehkan. Buat reservasi per unit. Tekan Proses sewa saat serah terima. Aktivasi langsung mengubah status menjadi Disewa. Gunakan tombol Kerusakan / biaya tambahan untuk mengembalikan satu unit dengan pemeriksaan. Pengembalian biasa dan kelompok tetap tersedia tanpa biaya tambahan.
- **Pelanggan** berada di bawah kalender. Satu kode grup dihitung satu pesanan, dengan pengelompokan berdasarkan kontak setelah spasi, tanda kurung dan tanda hubung dihapus. Nomor bersama dapat mewakili beberapa orang. Riwayat mencakup semua periode dan mengecualikan arsip.
- **Unit** mencatat servis sebagai pengeluaran dan menampilkan catatan pemeriksaan. Biaya servis berbeda dari tagihan tambahan pelanggan. Laporan laba per unit mengikuti periode yang dipilih di Dashboard atau Keuangan.
- **Keuangan** menghitung laba operasional dari tagihan dan pendapatan lain dikurangi modal kontrak dan pengeluaran. Pembayaran tidak dihitung ulang sebagai pendapatan. Piutang akhir periode mengecualikan pembayaran historis yang belum diketahui. Daftar piutang per pelanggan menampilkan saldo saat ini. Rekonsiliasi menganggap semua pembayaran dan transaksi manual tunai. Isi koreksi bersih untuk pergerakan non-tunai dan setoran. Setiap rekonsiliasi menyimpan hasil hitung tersendiri.
- **Laporan** dapat diunduh sebagai XLSX atau PDF dari Dashboard, Unit, dan Keuangan. File mencakup nama pelanggan dan saldo, jadi simpan dengan akses terbatas.
- **Pengaturan** memberi pemilik akses penuh. Daftarkan email terverifikasi lalu berikan ID usaha kepada staf secara terpisah. Sesudah masuk, staf memasukkan ID di layar awal penyiapan data atau Pengaturan akun mereka. Server hanya membagikan nomor unit, status, dan jam reservasi. Pencabutan berlaku pada permintaan berikutnya. Izin tidak dipindahkan melalui file backup atau pemulihan versi.

Uji peran secara terisolasi dengan `node --experimental-test-module-mocks --test tests/staff.test.js` pada Node 25. Pengujian memakai simulasi identitas dan basis data. Jalankan pengujian browser dengan `npm run test:e2e`, kemudian lint dan build secara berurutan.

## Kontrak versi 8

- Ekspor JSON menyertakan unit, transaksi, tarif, pengaturan, status demo, reservasi, rekonsiliasi, arsip dan aktivitas. File tidak memberi hak staf dan tidak memuat rantai backup. Pemulihan mempertahankan hak akses serta riwayat aktivitas tujuan. Versi 1–7 yang valid tetap dapat diimpor. Periksa jumlah data sebelum mengganti data usaha dengan file lama.
- Penulisan akun memerlukan schemaVersion 8 beserta koleksi operasional, staff dan history. Server menolak versi lain sebelum menulis. Aplikasi lama perlu dimuat ulang setelah versi baru tersedia. Pembaca v7 menolak v8. Jangan gunakan parser v7 untuk menulis snapshot yang sudah dimigrasi.
- Pemeriksaan jadwal memakai interval mulai inklusif dan selesai eksklusif. Reservasi untuk unit yang sama boleh mulai tepat saat jadwal sewa berakhir. Rental aktif tanpa waktu selesai yang dapat dipastikan harus diperiksa sebelum impor.
- Riwayat otomatis menyimpan maksimal lima keadaan sebelumnya dalam anggaran perkiraan 9,9 MiB untuk akun dan 2 MiB untuk tamu. Jika tidak ada satu pun yang muat, unduh backup revisi saat ini melalui Pengaturan → Data & Backup. Periksa file di perangkat sebelum menyetujui penyimpanan tanpa riwayat. Perubahan revisi membatalkan persetujuan sebelumnya. Aplikasi hanya mengetahui bahwa unduhan dimulai. Ukuran data utama di atas anggaran membatalkan penulisan. Kuota browser sebenarnya dapat lebih kecil.

## Arsip dan pemulihan

Di Keuangan, pilih ikon arsip untuk mengeluarkan transaksi dari laporan. Buka **Arsip transaksi** untuk memulihkannya. Pengarsipan rental aktif memerlukan konfirmasi bahwa unit sudah tidak digunakan. Pemulihan mengaktifkan kembali rental hanya bila unit yang sama masih tersedia. Gunakan pengembalian biasa untuk menyelesaikan sewa yang sah.

Di **Pengaturan → Data & Backup**, tinjau versi sebelum perubahan, unduh salinan saat ini, lalu konfirmasi penggantian seluruh data. Hingga lima versi tersimpan bersama data akun atau sesi tamu, sesuai kapasitas. Ekspor JSON memuat arsip dan keadaan saat ini tanpa riwayat versi. Simpan salinan terpisah karena riwayat ikut hilang jika penyimpanan akun atau sesi hilang.

Saat merilis, perbarui API dengan parser arsip dan riwayat sebelum frontend. Muat ulang tab lama sebelum melakukan perubahan.

## Ganti Unit pada Rental Aktif

Pada halaman **Rental**, pilih **Ganti Unit** di unit yang memiliki transaksi rental aktif. Cari unit pengganti yang tersedia, pilih alasan, kondisi unit lama, serta catatan, lalu tinjau dan pilih **Konfirmasi Ganti Unit**. Alasan **Lainnya** wajib disertai catatan. Kerusakan/masalah teknis menggunakan kondisi awal **Dalam Perbaikan** (`bengkel`); staf dapat meninjaunya sebelum konfirmasi.

ID transaksi, kode pesanan, data tamu, tanggal mulai, tarif, modal, laba, pembayaran, dan setoran dipertahankan. Referensi `bikeId`/`bikeNumber` mengikuti unit aktif; `originalBikeId`/`originalBikeNumber` dan `switchHistory` menyimpan rantai pergantian beserta alasan, catatan, kondisi unit lama, dan timestamp. Riwayat terlihat di kartu Rental dan Audit Transaksi pada Keuangan, termasuk setelah pengembalian. Aktivitas Terbaru menampilkan switch tanpa menambah transaksi finansial. Pengembalian individu/kelompok memproses unit aktif terakhir.

Unit dan transaksi disimpan dalam satu snapshot dengan pemeriksaan revisi. Kunci lokal lama dibaca untuk migrasi. Data lama tanpa histori dianggap belum pernah berganti unit. Backup versi 8 menyertakan histori unit dan tetap dapat mengimpor backup lama.

Ganti Unit pada akun tersimpan bersama transaksi dengan pemeriksaan revisi di server. Tab aktif memeriksa pembaruan berkala. Muat ulang tab versi lama setelah deployment. Penyesuaian tarif saat upgrade atau downgrade belum tersedia.

## Durasi Otomatis & Perpanjangan

Mulai Sewa menyediakan **½ Hari (12 jam)** atau jumlah hari penuh. Waktu mulai otomatis mengikuti waktu lokal ketika form baru dibuka; staf dapat mengoreksi tanggal/jam secara eksplisit. `startedAt` dan `dueAt` disimpan sebagai ISO UTC, disertai `rentalTimeZone` dari browser saat rental dibuat. Penambahan hari memakai kalender pada zona tersebut dan mempertahankan jam mulai; ½ hari selalu tepat 12 jam. Preview muncul sebelum rental dikonfirmasi.

Di **Pengaturan / Bisnis & Workflow / Durasi & Pengembalian**, atur `maxRentalDays` (default 30 hari) dan `dueSoonHours` (default 2 jam). Maksimum berlaku untuk total waktu sejak mulai, termasuk seluruh extension. Rental aktif menampilkan due, sisa waktu, serta status Aktif/Segera Jatuh Tempo/Terlambat. Satu clock bersama diperbarui setiap 30 detik dan saat tab kembali aktif. Lewat due tidak mengembalikan unit atau menutup rental.

Pilih **Perpanjang Rental** pada unit rental aktif, tentukan tambahan ½ hari/hari penuh, tinjau due baru dan biaya, lalu konfirmasi. Tambahan selalu dihitung dari due terakhir, termasuk ketika sudah terlambat. `extensionHistory` menyimpan due sebelum/sesudah, durasi tambahan, charge/modal, timestamp, tanggal keuangan pada zona rental, catatan, dan fakta keterlambatan saat extend. ID, customer, start, current unit, serta histori switch dipertahankan. Pengembalian menyimpan `dueAtOnReturn` terbaru dan keterlambatan aktual; unit yang dikembalikan tetap current unit terakhir.

Rental baru menggunakan snapshot rate per unit dan engine pricing di bawah. Extension memakai booked rate kontrak, termasuk setelah rate Unit diedit atau unit operasional diganti. Tidak ada perubahan rate atau charge otomatis akibat switch. Tarif ½ hari wajib eksplisit dan tidak diasumsikan 50% dari tarif harian.

`originalAmount`/`originalCostAmount` mempertahankan charge/modal awal untuk kompatibilitas, sedangkan `amount`/`costAmount` merupakan ringkasan total lifecycle yang dihasilkan engine. `settled`/`settledAt` tetap berarti **setoran modal ke bengkel**, bukan pembayaran customer. Setiap extension memiliki status setoran sendiri. Keuangan/Dashboard membaca proyeksi ledger base/extension/adjustment/payment dari **satu transaksi rental tersimpan**; nilai total tidak ditambahkan lagi sebagai baris finansial.

Rental lama tanpa due tidak ditebak waktunya. Dialog perpanjangan meminta waktu mulai/due yang benar-benar disepakati, lalu mencatat bahwa waktu legacy dikonfirmasi pada event pertama. Sebelum konfirmasi, data lama tidak ditulis ulang. Extension memakai snapshot atomik dan Web Lock yang sama dengan Switch Unit, dengan pemeriksaan due, jumlah extension, current unit, status rental, dan maksimum terbaru. Kegagalan storage atau dialog stale tidak menghasilkan biaya/histori sebagian. Tidak ada identitas staf palsu; aplikasi belum memiliki autentikasi.

## Rate-Based Rental Engine

Root cause sebelumnya: `rentalRates[type].price` disalin ke `form.prices[bikeId]` lalu langsung ke `transaction.amount`. Durasi hanya menentukan due; biaya awal tidak dikalikan durasi. `settled` mencatat modal yang disetor, dan belum ada ledger pembayaran pelanggan.

Arsitektur sekarang: **Unit → Rate → Snapshot kontrak → Duration → Charges → Payments → Balance**. `src/lib/rentalDuration.js` menangani waktu; `src/lib/rentalPricing.js` menangani validasi integer Rupiah, kalkulasi charge, extension, pembayaran, saldo, dan proyeksi ledger. Formula tidak dihitung ulang di UI/Finance.

- Atur **Rate Harian**, **Rate ½ Hari**, **Modal Harian**, dan **Modal ½ Hari** pada editor **Unit**. Nilai disimpan sebagai angka integer; kosong berarti belum dikonfigurasi dan 0 harus eksplisit. Modal juga mengikuti jumlah periode yang ditagihkan. Tarif/modal yang diperlukan wajib tersedia sebelum rental baru dibuat. Data demo baru memiliki konfigurasi contoh eksplisit; unit tersimpan lama tidak mewarisi tarif demo atau harga per tipe.
- Saat booking, `bookedDailyRate`, `bookedHalfDayRate`, `bookedDailyCost`, dan `bookedHalfDayCost` disalin dari Unit. Snapshot tidak ikut berubah saat Unit diedit atau diganti. Form yang memakai snapshot rate stale ditolak pada konfirmasi. Riwayat perubahan rate disimpan di `bike.rateHistory`.
- `baseCharge = bookedDailyRate × billableDays`; ½ hari memakai satu periode `bookedHalfDayRate`. Billable duration dihitung dari `startedAt`/`originalDueAt` pada zona kontrak, bukan jumlah tanggal yang disentuh. Rental 23:00 → besok 23:00 adalah 1 hari. Extension memakai booked rate × tambahan durasi dari due terakhir.
- `adjustments` menyimpan penyesuaian awal bertanda positif/negatif dengan alasan wajib. Ini menggantikan override total manual; base/rate tetap dapat diaudit. Total charge tidak boleh negatif.
- `totalCharge` dihitung dari base + seluruh extension + adjustments; bukan transaksi tambahan. `payments` hanya mencatat uang yang benar-benar diterima, dengan nominal, tanggal aktual, waktu pencatatan, dan catatan. Pembayaran booking default 0. Tambahkan pembayaran melalui **Keuangan / Catat Pembayaran**; review dan konfirmasi sebelum tersimpan. Pembayaran tidak mengubah charge atau setoran modal.
- `amountPaid`, `balanceDue`, dan status **Belum Dibayar / Dibayar Sebagian / Lunas** diturunkan dari ledger. Saldo = total charge − jumlah pembayaran. Overpayment dan nominal pecahan/NaN/tidak aman ditolak; refund belum menjadi workflow aplikasi ini.
- Keuangan membedakan **Pendapatan / Charges**, **Pembayaran Diterima**, **Piutang**, **Total Biaya**, **Laba Akrual**, dan **Setoran Rental**. Laba akrual = charge + pendapatan manual − modal − expense. Pembayaran periode mengikuti tanggal pembayaran; charge/modal extension mengikuti tanggal extension. Piutang adalah saldo kumulatif sampai akhir filter (termasuk rental selesai yang belum lunas), bukan penjumlahan selisih arus kas pada periode saja. Pendapatan manual tetap berarti uang diterima.
- Pengembalian hanya menutup operasional unit dan memakai due terakhir; tidak menandai customer lunas atau mengubah charge/payment. Pencatatan payment tetap tersedia untuk rental yang sudah dikembalikan. Payments memakai snapshot atomik/Web Locks serta pemeriksaan total dan jumlah payment agar double-click, tab stale, atau storage gagal tidak membuat pembayaran ganda/sebagian.

### Migrasi dan kompatibilitas

Tidak ada migrasi massal yang menulis ulang transaksi. Snapshot operasional tetap versi 1 (field baru bersifat tambahan); backup menjadi versi 8 dan importer tetap menerima backup lama.

| Data existing | Perlakuan |
| --- | --- |
| `rentalRates[type].price/cost` | Harga/modal per transaksi lama, **bukan** bukti daily rate. Tetap disimpan sebagai referensi lama di Pengaturan; tidak otomatis dipindahkan ke Unit atau rental baru. |
| Unit tanpa `dailyRate/halfDayRate/dailyCost/halfDayCost` | Dinormalisasi sebagai belum diatur; staf menetapkan rate/modal secara eksplisit di Unit. Field rate eksplisit yang valid tetap dipakai. |
| Rental `amount/originalAmount` dan extension lama | Total dan histori historis dipertahankan. Tidak dibagi durasi atau dihitung ulang menggunakan rate Unit sekarang. |
| Rental tanpa booked rate | Tetap legacy. Extension mempertahankan workflow tarif extend lama per tipe atau input manual yang ditinjau; tidak mengarang snapshot kontrak dari total lama. |
| Rental tanpa ledger pembayaran atau `amountPaid` eksplisit | Pembayaran dan saldo **belum dicatat**, bukan otomatis 0/lunas. Keuangan menampilkan charge yang belum memiliki data pembayaran secara terpisah dari piutang terverifikasi. |
| Mulai payment tracking rental lama | Staf wajib meninjau seluruh pembayaran dan mengonfirmasi nominal awal terverifikasi (termasuk 0 bila benar-benar belum dibayar). Event mencatat adopsi data lama; charge dan setoran lama tetap utuh. |
| `settled/settledAt` lama | Tetap setoran modal; tidak diubah menjadi bukti pembayaran pelanggan. |

Contoh acceptance: 3 × Rp50.000 = charge Rp150.000; pembayaran Rp100.000 menghasilkan saldo Rp50.000 dan status Dibayar Sebagian. Extend 2 hari menghasilkan tambahan Rp100.000, durasi total 5 hari, dan charge Rp250.000 sekali. Rate Unit berubah menjadi Rp60.000 hanya berlaku untuk rental baru. Switch ke Unit Rp70.000 mempertahankan booked rate Rp50.000.

## Fitur Utama

- Filter harian sebagai default, filter cepat minggu/bulan/tahun, dan satu kalender rentang dinamis.
- Dashboard real-time dengan pintasan sewa, pengembalian, dan setoran.
- Direktori stok real-time yang menampilkan seluruh nomor unit berdasarkan status, dilengkapi pencarian dan ringkasan per tipe.
- Dashboard modular: periode bawaan, ambang peringatan stok, dan visibilitas setiap widget dapat diatur.
- Popup penyewaan multi-unit dengan pencarian, pilih semua, satu data tamu, serta harga per unit.
- Pesanan berkelompok dengan kode transaksi dan pengembalian seluruh unit dalam satu klik.
- Katalog Armada dengan pencarian, filter status, penomoran otomatis, pengeditan, serta kontrol kondisi langsung.
- Riwayat transaksi berkelompok per tanggal dengan ringkasan masuk, keluar, dan laba.
- Rate dan modal per periode untuk masing-masing unit; referensi harga lama dan tambah/hapus tipe tetap tersedia.
- Pengaturan identitas bisnis, lokasi etalase, penanggung jawab, awalan nomor unit, dan kode transaksi sewa.
- Pemeriksaan kesehatan data untuk nomor duplikat, transaksi yatim, dan tarif bermargin negatif.
- Backup JSON versi 8 dengan histori pergantian unit, impor data lama, dan pemulihan data demo lengkap dengan konfigurasi sistem.
- Pemisahan workflow: status sewa hanya diaktifkan melalui Rental agar unit dan transaksi selalu sinkron.
- Sidebar desktop, navigasi bawah mobile, akses keyboard, notifikasi tindakan, dan dukungan reduced-motion.
- Metadata SEO, Open Graph, JSON-LD, sitemap, robots, manifest, dan social preview.

## Stack

- React 18
- Vite
- Tailwind CSS
- Lucide React
- GitHub Pages untuk deployment statis

## Struktur Repo

```text
.
|-- public/
|-- src/
|   |-- components/
|   |   |-- AppShell.jsx
|   |   |-- DateRangeFilter.jsx
|   |   |-- EmptyState.jsx
|   |   `-- StatusBadge.jsx
|   |-- data/seed.js
|   |-- lib/
|   |   |-- dateFilters.js
|   |   |-- domain.js
|   |   |-- formatters.js
|   |   `-- storage.js
|   |-- pages/
|   |   |-- DashboardPage.jsx
|   |   |-- FinancePage.jsx
|   |   |-- FleetPage.jsx
|   |   |-- RentalPage.jsx
|   |   `-- SettingsPage.jsx
|   |-- App.jsx
|   |-- index.css
|   `-- main.jsx
|-- tests/e2e/app.spec.js
|-- index.html
|-- package.json
|-- playwright.config.js
|-- tailwind.config.js
`-- vite.config.js
```

## Menjalankan Lokal

```bash
npm install
npm run dev
```

## Build Produksi

```bash
npm run build
npm run preview
```

## Pemeriksaan Kualitas

```bash
npm run lint
npm run test:e2e
npm audit --omit=dev
```

Domain tests pricing/durasi/switch serta end-to-end berjalan pada Chrome desktop dan viewport Pixel 7. Acceptance mencakup 1/2/3/5/10 hari, ½ hari eksplisit, live preview, snapshot setelah edit/switch, extension, pembayaran sebagian/lunas, agregasi tanpa double count, legacy, storage failure, dan konkurensi antartab. Tidak ada typecheck terpisah karena project menggunakan JavaScript.

## Deploy GitHub Pages

Project ini dipublish dari branch `gh-pages`.

```bash
npm run deploy
```


## Rilis kontrak v8

Jalankan build dari lockfile yang sama dengan sumber API. Uji pada cabang Neon terpisah dengan URL Auth milik cabang uji. Fungsi memakai entry server/index.js, runtime Node 24 dan DATABASE_URL bawaan cabang. Bundle harus menyertakan dependensi relatif di src/lib serta src/data.

Aktifkan API v8 sebelum memublikasikan frontend v8. Jalankan server/m08-v8.sql dalam transaksi pada database tujuan setelah fungsi v8 aktif. Trigger memeriksa format penulisan baru tanpa menulis ulang data sebelumnya. Klien lama yang masih terbuka harus dimuat ulang. Jika rilis bermasalah, pertahankan API dan pembaca v8 serta gunakan perbaikan kompatibel. Jangan mengaktifkan penulis v7 terhadap data v8.
