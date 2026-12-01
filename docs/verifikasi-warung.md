# Verifikasi data warung untuk rekomendasi

Rujukan: [#62 Verifikasi data warung dan fixture koordinat uji](https://github.com/arinevangelicaa/Kobi/issues/62).

Pemeriksaan dari kode mencocokkan 17 warung di `docs/data-warung.md` dengan 17 warung di `prisma/seed.ts`. Nama dan jam buka/tutup sesuai pada semua baris. Koordinatnya sesuai dengan toleransi 0,000001 derajat karena pembulatan. Pemeriksaan ini membuktikan kesesuaian antarfile. Jam operasional aktual tetap perlu dikonfirmasi.

Nilai `diverifikasi_pada` di seed diisi dengan tanggal saat baris baru dibuat. Tanggal tersebut belum merekam kapan jam buka atau koordinat diperiksa di lapangan. Saat tim memperoleh tanggal survei aktual, gunakan tanggal itu untuk revisi data.

Gunakan titik berikut sebagai koordinat uji dari daftar yang sudah dicatat tim.

| Area uji | Latitude | Longitude | Skenario |
| --- | ---: | ---: | --- |
| Pogung Kidul | -7.763461 | 110.373656 | Dengan budget Rp20.000 dan sela 90 menit, cek kandidat sekitar Pogung. |
| Karangmalang | -7.777245 | 110.384740 | Cek perubahan urutan kandidat ketika titik awal berpindah. |
| Papringan | -7.775623 | 110.395406 | Bandingkan hasil pada jam buka dan setelah jam tutup. |

Prioritas cek ulang adalah jam Warmindo Pamungkas Pogung yang tercatat 00.00–23.59 dan jam tutup 16.55 untuk Ayam Goreng Ninit serta M Mie Resto Jakal. Untuk tiap konfirmasi, catat nama warung, sumber, tanggal cek, jam, dan koreksi koordinat bila ada.
