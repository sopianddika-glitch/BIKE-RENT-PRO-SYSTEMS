# Catatan pembaruan

## 21 Desember 2026 · Kontrak data v8

### M08.5

- API menyertakan versi pada snapshot Neon. Trigger database memeriksa versi dan koleksi wajib pada penulisan baru, tanpa konversi massal data lama.
- Setelah pembaruan, muat ulang semua tab sebelum menyimpan transaksi.

### M08.1–M08.4

- Backup dan penulisan API versi 8 melindungi reservasi, rekonsiliasi dan arsip. Versi lama masih dapat diimpor melalui pratinjau.
- Impor dan penyimpanan menolak reservasi yang berbenturan dengan rental aktif pada unit yang sama.
- Ekspor XLSX memakai write-excel-file. Runtime React dipisahkan dari kode aplikasi.
- Jika riwayat otomatis tidak muat, unduh dan konfirmasi salinan revisi terkini sebelum melanjutkan. Perubahan yang melampaui kapasitas dibatalkan.

### Modul operasional

- Status sinkronisasi dan waktu pemeriksaan muncul di header akun. Sinkronisasi memeriksa revisi saat koneksi kembali dan setiap menit ketika tab terlihat.
- Data & Backup menampilkan 100 aktivitas terakhir. Sesi yang habis meminta pengguna untuk masuk kembali.

- Dashboard dan Keuangan menampilkan kinerja periode, piutang, dan laporan per unit. Ekspor Excel dan PDF tersedia.
- Rental mencakup reservasi, kalender ketersediaan, riwayat pelanggan, pemeriksaan kerusakan dan tagihan tambahan.
- Unit mendukung biaya servis. Keuangan mendukung rekonsiliasi kas harian.
- Pemilik dapat memberi atau mencabut akses staf untuk membaca status dan jadwal unit. Perbarui API sebelum merilis antarmuka baru.

- Impor data browser memerlukan daftar unit dan transaksi lengkap. Data demo dan penyimpanan lama yang tidak lengkap ditolak.
- Di Keuangan, tindakan arsip menggantikan hapus transaksi. Pembayaran, setoran, perpanjangan dan histori unit ikut diarsipkan. Rental aktif perlu konfirmasi sebelum unit dilepas atau disewa kembali.
- Pengaturan → Data & Backup menampilkan hingga lima versi sebelumnya sesuai kapasitas. Pemulihan mengganti seluruh data termasuk arsip, setelah pengguna mengunduh backup saat ini.
- Ekspor JSON menyertakan arsip. Gunakan versi aplikasi yang mendukung arsip ketika mengimpor kembali. Riwayat otomatis berada di penyimpanan yang sama dengan data utama. Simpan juga salinan terpisah.

## 22 November 2026

- **Keuangan.** Gunakan tombol **+ Catat Keuangan** di atas halaman untuk mencatat pendapatan lain atau pengeluaran operasional. Dialog menampilkan pesan validasi dan menutup setelah transaksi tersimpan.
- **Tampilan.** Header lebih ringkas di Dashboard, Rental, Unit, Keuangan, dan Pengaturan. Aksi Dashboard, filter tanggal, dan KPI terlihat lebih awal. Tabel Unit dan Pengaturan lebih mudah digunakan di layar sempit.
- **Penyimpanan.** Armada, transaksi, tarif, dan pengaturan disimpan sebagai satu snapshot. Pemeriksaan revisi melindungi penulisan serentak antartab. Pesan kesalahan muncul jika browser gagal membaca atau menulis data.
- **Backup dan reset.** Impor memvalidasi file dan menampilkan pratinjau. Impor dan reset meminta unduhan salinan data saat ini sebelum konfirmasi. Aplikasi menolak pratinjau jika revisi data sudah berubah.

Setelah pembaruan, muat ulang semua tab aplikasi yang terbuka sebelum mencatat transaksi. Data tersimpan pada browser masing-masing. Simpan file backup di lokasi yang aksesnya terbatas karena file dapat memuat nama dan kontak pelanggan.
