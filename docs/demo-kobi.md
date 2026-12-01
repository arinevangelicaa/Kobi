# Naskah demo dan cek penerimaan Kobi

Rujukan: [#16 Persiapan demo](https://github.com/arinevangelicaa/Kobi/issues/16) dan [#14 Testing](https://github.com/arinevangelicaa/Kobi/issues/14).

Siapkan URL aplikasi uji, akun demo, data warung, dan izin lokasi bila ingin mencoba GPS. Gunakan akun serta database uji agar peserta demo dapat membuat catatan tanpa memakai data produksi.

| Langkah | Tindakan saat demo | Hasil yang diperiksa |
| --- | --- | --- |
| 1 | Daftar atau masuk dengan akun demo. Buka Profil dan isi data dasar. | Profil menampilkan data yang disimpan. |
| 2 | Tambahkan satu jadwal kuliah, muat ulang, lalu hapus jadwal uji. | Jadwal muncul setelah dimuat ulang dan hilang setelah dihapus. |
| 3 | Di Catat, masukkan “nasi ayam dan es teh”. | Catatan tercatat. Jika estimasi tertunda, statusnya terlihat dan pengguna bisa mencoba ulang. |
| 4 | Buka Beranda, lihat kesenjangan gizi, lalu isi check-in energi dan fokus. | Nilai tampil dengan disclaimer dan check-in tersimpan. |
| 5 | Buka Rekomendasi. Coba Pusat kampus, anggaran Rp20.000, dan sela 90 menit ketika warung buka. | Menu sesuai anggaran dan waktu. Jika hasil kosong, periksa jam buka dan gunakan titik uji yang sesuai. |
| 6 | Buka Beranda untuk melihat pola mingguan. Buka Riwayat dan cek tab Makan serta Analisis. | Catatan muncul di akun yang sama. Jika data mingguan belum cukup, tampilkan kondisi tersebut. |
| Opsional | Buka Split Bill. Masukkan Rp10.000 dan bagi ke tiga nama dengan pajak 0%. | Jumlah bagian Rp3.334 + Rp3.333 + Rp3.333 tepat Rp10.000. |

Jika lokasi ditolak, pilih Pusat kampus. Jika Bedrock terkendala, perlihatkan catatan yang tetap tersimpan dan alur coba ulang. Untuk menunjukkan hasil estimasi, siapkan contoh yang sudah diverifikasi di akun demo.

Sebelum demo, catat **lulus**, **gagal**, atau **belum diuji** untuk setiap baris, beserta commit, perangkat, dan tanggal. Hasil akun demo dan koneksi AWS masih perlu diuji pada lingkungan tim. Mode simpan Split Bill lintas perangkat dan OCR memerlukan backend sebelum dapat didemokan.
