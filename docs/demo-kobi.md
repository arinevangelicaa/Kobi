# Naskah demo dan cek penerimaan Kobi

Rujukan: [#16 Persiapan demo](https://github.com/arinevangelicaa/Kobi/issues/16) dan [#14 Testing](https://github.com/arinevangelicaa/Kobi/issues/14).

Siapkan URL aplikasi uji, akun demo, data warung, dan izin lokasi bila ingin mencoba GPS. Gunakan akun serta database uji agar peserta demo dapat membuat catatan tanpa memakai data produksi.

| Langkah | Tindakan saat demo | Hasil yang diperiksa |
| --- | --- | --- |
| 1 | Daftar atau masuk dengan akun demo. Buka Profil dan isi data dasar. | Profil menampilkan data yang disimpan. |
| 2 | Tambahkan satu jadwal kuliah, muat ulang, lalu hapus jadwal uji. | Jadwal muncul setelah dimuat ulang dan hilang setelah dihapus. |
| 3 | Di Catat, masukkan “nasi ayam dan es teh”. | Catatan tercatat. Jika estimasi tertunda, statusnya terlihat dan pengguna bisa mencoba ulang. |
| 4 | Buka Beranda, lihat kesenjangan gizi, lalu isi check-in energi dan fokus. | Nilai tampil dengan disclaimer dan check-in tersimpan. |
| 5 | Buka Rekomendasi. Pilih Pusat kampus, isi anggaran Rp20.000, lalu pilih Sesuai jadwal jika ada kelas berikutnya. Pilih salah satu menu dan buka Catat setelah makan. | Kobi membaca sela dari jadwal. Nama menu terisi di Catat dan masih bisa diedit sebelum disimpan. Jika hasil kosong, periksa jam buka atau sesuaikan anggaran dan sela waktu. |
| 6 | Buka Beranda untuk melihat pola mingguan. Buka Riwayat dan cek tab Makan serta Analisis. | Catatan muncul di akun yang sama. Jika data mingguan belum cukup, tampilkan kondisi tersebut. |
| Opsional | Buka Split Bill. Masukkan Rp10.000 dan bagi ke tiga nama dengan pajak 0%. | Jumlah bagian Rp3.334 + Rp3.333 + Rp3.333 tepat Rp10.000. |

Jika lokasi ditolak, pilih Pusat kampus. Jika Bedrock terkendala, perlihatkan catatan yang tetap tersimpan dan alur coba ulang. Untuk menunjukkan hasil estimasi, siapkan contoh yang sudah diverifikasi di akun demo.

Sebelum demo, catat **lulus**, **gagal**, atau **belum diuji** untuk setiap baris, beserta commit, perangkat, dan tanggal. Hasil akun demo dan koneksi AWS masih perlu diuji pada lingkungan tim. Mode simpan Split Bill lintas perangkat dan OCR memerlukan backend sebelum dapat didemokan.

## Bukti uji Profil dan Rekomendasi

| Skenario | Hasil |
| --- | --- |
| [Profil dan Jadwal #61](https://github.com/arinevangelicaa/Kobi/issues/61), browser lokal pada `d526dd3` dengan basis data uji | Nama yang diubah dan jadwal baru tetap tampil setelah muat ulang. Jadwal yang dihapus tetap hilang setelah muat ulang. |
| [Rekomendasi #60](https://github.com/arinevangelicaa/Kobi/issues/60), browser lokal pada `d526dd3` dengan basis data uji | Pusat kampus dan Sesuai jadwal menghasilkan menu. Saat jadwal kosong, Kobi menawarkan pengaturan jadwal atau sela manual. |
| Rekomendasi, browser lokal dengan simulasi Geolocation | Izin diterima dengan koordinat contoh UGM menghasilkan menu. Izin ditolak menampilkan pesan dan opsi Pusat kampus. Koordinat contoh yang jauh menghasilkan pesan kosong dan opsi yang sama. Setelah memilih menu, Catat setelah makan mengisi nama menu pada formulir. |

Dialog izin dan koordinat perangkat sungguhan belum diuji. Simulasi menguji respons aplikasi dan jalur pemulihan tanpa membaca lokasi pribadi.

## Cek singkat setelah deploy (#14 dan #16)

Gunakan URL HTTPS dan akun uji tim. Pastikan database tujuan memiliki katalog seed.
Catat versi, waktu WIB, perangkat, dan hasil setiap langkah. Tandai langkah yang
belum bisa dijalankan karena URL atau layanan belum tersedia.

| Cek | Langkah dan hasil yang diharapkan |
| --- | --- |
| Aplikasi | Buka `/api/health`. Respons HTTP 200 dengan `status: ok` menandakan proses web merespons. |
| Login | Masuk dengan akun uji dan pastikan Beranda terbuka. |
| Basis data | Catat “nasi putih 150 g dan satu telur dadar”. Muat ulang Riwayat Makan. Catatan baru masih terlihat, termasuk ketika estimasi tertunda. |
| Bedrock | Di Catat atau Riwayat, periksa estimasi pada catatan baru. Jika tertunda, coba estimasi lagi sekali. Jika masih tertunda, tandai Bedrock gagal dan catat ID permintaan jika tersedia. |
| Katalog | Buka Rekomendasi, pilih Pusat kampus, Rp30.000, dan 2 jam pada jam buka warung uji. Pastikan satu menu yang sesuai tampil dan dapat dipilih. |

Untuk Split Bill, pakai dua sesi akun yang sama dan satu akun berbeda sesuai
[skenario penerimaan #94](spec-split-bill-history.md#verifikasi-dan-kriteria-selesai).

Uji lokal 2 Desember 2026 dengan PostgreSQL terisolasi dan 51 menu seed:
health merespons, akun uji bisa masuk, catatan makan tetap ada setelah muat
ulang, dan pencarian Pusat kampus menghasilkan menu. Alur estimasi tertunda
tampil saat Bedrock dinonaktifkan. Hasil ini belum mencakup koneksi Bedrock
dan database pada deployment AWS.

### Pembanding waktu jalan kaki sekitar UGM

Rute satu arah dihitung menggunakan profil pejalan kaki Valhalla dari koordinat
Pusat kampus pada 2 Desember 2026 WIB. Jarak rute berasal dari jaringan jalan
OpenStreetMap. Pengujian ini membandingkan estimasi peta dan Kobi, tanpa pengukuran lapangan.
[Valhalla dan OpenStreetMap](https://valhalla.github.io/valhalla/api/turn-by-turn/overview/)

| Tujuan | Jarak lurus | Jarak rute | Waktu Valhalla | Perkiraan Kobi |
| --- | --- | --- | --- | --- |
| Warmindo Pamungkas | 0,64 km | 0,67 km | 8 menit | 13 menit |
| Mie Ayam Afui | 0,30 km | 0,42 km | 5 menit | 6 menit |
| Preksu Colombo | 1,39 km | 2,24 km | 27 menit | 28 menit |

Saat menyaring menu, Kobi menambahkan waktu pergi, waktu pulang, dan 25 menit
untuk pesan serta makan. Waktu yang ditampilkan pada kartu mencakup ketiganya.
