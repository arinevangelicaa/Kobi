# Kobi

Aplikasi berbasis AI yang membantu mahasiswa melacak kebutuhan gizi dan menemukan makanan terjangkau dari ekonomi pangan informal — warung, kaki lima, dan pasar di sekitar kampus.

*Project Senior Project TI — Departemen Teknik Elektro dan Teknologi Informasi, Fakultas Teknik, Universitas Gadjah Mada*

- **Aplikasi Live (AWS Lightsail):** [https://13-228-252-236.sslip.io/](https://13-228-252-236.sslip.io/)
- **Halaman Dokumentasi (GitHub Pages):** [https://arinevangelicaa.github.io/Kobi/](https://arinevangelicaa.github.io/Kobi/)

---

## Tentang

Mahasiswa dengan jadwal kuliah padat sering kesulitan makan dengan gizi seimbang karena keterbatasan waktu, anggaran, dan informasi tentang tempat makan terdekat yang sesuai kebutuhan mereka. Aplikasi pelacak gizi yang ada saat ini dibangun untuk sistem pangan formal — kantin dengan menu tetap, supermarket berbarcode, dan basis data nutrisi resmi — sehingga tidak berfungsi baik untuk makanan warung atau kaki lima yang menjadi sumber makan utama mahasiswa Indonesia.

Kobi mencatat pola makan dalam bahasa sehari-hari, menganalisis kesenjangan gizi harian (bukan sekadar hitung kalori), dan merekomendasikan menu bergizi dengan anggaran terbatas dari vendor terdekat, disesuaikan dengan sela jadwal kuliah pengguna.

## Masalah yang Diselesaikan

1. Sulit makan bergizi karena jadwal kuliah padat
2. Warung dan kaki lima tidak punya info gizi resmi
3. Sulit tahu tempat makan terdekat sesuai anggaran

## Diferensiasi

Riset kompetitor (BeCute, Bussin, CollegeMacros, Studelicious, PlateLens) menunjukkan hampir seluruh fitur yang direncanakan sudah tersedia di pasar, namun seluruh kompetitor dibangun untuk sistem pangan negara maju. Tidak ada yang menangani vendor tanpa label gizi atau barcode, transaksi tunai dengan harga informal, jam operasional tidak tetap, serta penamaan makanan lokal seperti "nasi kucing", "gudeg", atau "es teh tawar".

- **Input teks bebas** untuk makanan warung tanpa label gizi, bukan pemindaian barcode
- **Basis data vendor informal** yang tidak dijangkau kompetitor manapun
- **Pendekatan kesenjangan gizi**, bukan hitung kalori — keputusan etis, bukan sekadar teknis

Analisis kompetitor lengkap: [docs/brainstorm.md](docs/brainstorm.md)

## Fitur

### MVP

| ID | Fitur | Deskripsi |
|---|---|---|
| F1 | Pencatatan makan teks bebas | Pengguna mengetik apa yang dimakan dalam bahasa sehari-hari, contoh: "nasi telur dan es teh dari warung deket kost", serta dapat melihat dan menghapus catatan pada riwayat |
| F2 | Estimasi dan analisis kesenjangan gizi | Model AI memperkirakan kandungan gizi dan membandingkannya dengan kebutuhan harian, menampilkan kekurangan seperti protein atau zat besi, bukan hitungan kalori |
| F3 | Katalog warung lokal | Katalog awal berisi 17 warung dan 51 menu di sekitar UGM dengan harga dan estimasi gizi |
| F4 | Rekomendasi lokasi dan waktu | Menyarankan menu berdasarkan anggaran, lokasi, pilihan transportasi, sela jadwal kuliah, dan kebutuhan gizi |
| F5 | Check-in energi dan fokus | Setelah mencatat makan, pengguna bisa mengisi tingkat energi dan fokus. Beranda menampilkan pola mingguan ketika data cukup |

#### Titik awal rekomendasi

Pilihan **Pusat kampus** memakai titik tetap di kawasan Bulaksumur, sekitar 160 meter di utara Balairung UGM. Kobi menghitung jarak dan perkiraan waktu tempuh ke warung dari koordinat [`-7.7662, 110.3788` di Google Maps](https://www.google.com/maps/search/?api=1&query=-7.7662%2C110.3788). Pilihan **Lokasiku sekarang** memakai lokasi perangkat jika izin diberikan.

Nama warung dapat dibuka di Google Maps. Jarak di kartu dihitung dalam garis lurus. Perkiraan durasi mencakup perjalanan pergi-pulang dan waktu untuk pesan serta makan.

### Split Bill

Pembuat tagihan masuk dengan akunnya, mencatat item, lalu membagi pesanan berdasarkan nama peserta. Hasilnya bisa disimpan ke riwayat akun dan dibagikan. Riwayat dirancang untuk dibuka dengan akun yang sama di perangkat lain. [Skenario uji lintas perangkat](docs/spec-split-bill-history.md#verifikasi-dan-kriteria-selesai)

OCR struk adalah fitur tambahan dalam backlog. Saat ini alur unggah menampilkan item contoh. Gunakan **Catat manual** untuk demo pembagian tagihan. [#17 OCR struk](https://github.com/arinevangelicaa/Kobi/issues/17)

### Roadmap (di luar cakupan proyek ini)

- Pencatatan makan bersama secara sosial/real-time
- Pengenalan foto makanan otomatis (computer vision), membutuhkan dataset yang belum ada
- Crowdsourcing data vendor skala besar dari pengguna
- Lisensi data agregat ke pihak ketiga, seperti dinas kesehatan atau platform pesan-antar

## Arsitektur

```
[Aplikasi Klien (Web/Mobile ringan)]
              |
              v
      [API Layer / Backend]
              |
   +----------+----------+
   |                     |
   v                     v
[Amazon Bedrock      [Jarak garis lurus
 model Amazon Nova    (Haversine, lokal)]
 estimasi gizi &
 insight energi/fokus
   |                     |
   +----------+----------+
              |
              v
     [PostgreSQL 16]
      - users
      - meal_logs
      - vendors
      - checkins (energi/fokus)
```

| Layanan | Peran | Fitur terkait |
|---|---|---|
| Amazon Bedrock (model Amazon Nova) | Mengubah teks bebas menjadi estimasi gizi terstruktur, menghasilkan insight pola energi/fokus dalam bahasa natural | F1, F2, F5 |
| Jarak garis lurus (Haversine) | Menghitung jarak ke warung sebagai dasar perkiraan waktu tempuh menurut pilihan transportasi | F4 |
| Layanan OCR struk (rencana: Amazon Textract) | OCR struk tulisan tangan warung untuk fitur split bill | S1 (stretch) |
| Computer vision (belum dipilih) | Pengenalan foto makanan otomatis | Roadmap v2 |

### Tech Stack

| Lapisan | Pilihan |
|---|---|
| Bentuk produk | Web app responsif, dioptimalkan untuk browser ponsel |
| Frontend | Next.js 16 (App Router) + TypeScript + Tailwind CSS |
| Backend | Route Handlers Next.js, satu repo dengan frontend |
| Basis data | PostgreSQL 16 + Prisma |
| Autentikasi | Auth.js (NextAuth) dengan email dan kata sandi |
| Hosting | AWS Lightsail dengan Docker Compose dan Caddy ([panduan infrastruktur](infra/aws/README.md)) |

### Diagram Infrastruktur AWS

![Diagram infrastruktur Kobi di AWS: browser, Caddy, aplikasi Next.js, PostgreSQL, dan Amazon Bedrock pada satu instance Lightsail](docs/arsitektur-aws.png)

Detail arsitektur, kontrak API, skema kolom, dan algoritma: [docs/architecture.md](docs/architecture.md)

## Menjalankan Secara Lokal

Butuh Node.js 22 atau lebih baru dan akses ke PostgreSQL. Gunakan basis data pengembangan atau uji yang terpisah dari basis data demo.

```bash
npm install                    # sekaligus mengaktifkan git hook repo
cp .env.example .env            # isi DATABASE_URL dan AUTH_SECRET; kunci Bedrock opsional
npm run db:generate            # Prisma Client tidak ikut di repo
npm run db:migrate             # menerapkan migrasi ke basis data pengembangan
npm run db:seed                # mengisi katalog warung dan menu
npm run dev                    # http://localhost:3000
```

Di PowerShell, salin konfigurasi dengan `Copy-Item .env.example .env`. Jika PowerShell memblokir `npm.ps1`, gunakan `npm.cmd` untuk perintah npm.

### Aturan Commit

Pesan commit hanya satu baris subjek, tanpa body dan tanpa trailer atribusi.
Aturan ini ditegakkan oleh [.githooks/commit-msg](.githooks/commit-msg).

`npm install` menjalankan `git config core.hooksPath .githooks` lewat skrip
`prepare`. Kalau melewatkan `npm install`, aktifkan manual:

```bash
git config core.hooksPath .githooks
```

Perintah lain: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

GitHub Actions menjalankan lint, pemeriksaan tipe, tes, build, dan tes integrasi PostgreSQL. [Konfigurasi CI](.github/workflows/main.yml)

## Deploy dan Demo

Aplikasi live di AWS Lightsail ([https://13-228-252-236.sslip.io/](https://13-228-252-236.sslip.io/)) telah diverifikasi hingga 3 Desember 2026 (HTTPS, migrasi PostgreSQL, katalog 17 warung dan 51 menu, estimasi Amazon Bedrock, rekomendasi, Split Bill lintas perangkat, dan hapus catatan makan), dengan 624 unit test dan 131 tes integrasi PostgreSQL lulus di GitHub Actions. Workflow deploy GitHub Actions dipicu manual dan masih menunggu verifikasi. [Catatan pengujian AWS](infra/aws/README.md)

Sebelum demo, cek URL HTTPS dan versi yang berjalan. Gunakan akun uji untuk memastikan login, pencatatan makan, estimasi gizi, rekomendasi, dan riwayat Split Bill lintas perangkat berfungsi di versi tersebut. [Naskah demo dan cek penerimaan](docs/demo-kobi.md)

## Skema Data

Daftar tabel mengikuti [skema Prisma](prisma/schema.prisma). Rancangan awal tersedia di [diagram ERD](docs/erd.drawio) dan [dokumen arsitektur](docs/architecture.md).

| Kelompok | Tabel |
|---|---|
| Pengguna dan jadwal | `users`, `class_schedules`, `nutrition_targets` |
| Pencatatan makan | `meal_logs`, `nutrition_estimates`, `checkins` |
| Vendor dan rekomendasi | `vendors`, `menu_items`, `recommendations` |
| Riwayat Split Bill | `split_bill_history` |
| Tabel struk dan pembagian | `receipts`, `receipt_items`, `bill_shares` |

## Alur Pengguna Utama

1. Pengguna membuka aplikasi dan mencatat makanan yang baru dikonsumsi dalam teks bebas.
2. Aplikasi menampilkan estimasi gizi dan kesenjangan gizi harian saat itu.
3. Aplikasi menanyakan tingkat energi dan fokus pengguna secara singkat.
4. Jika ada celah waktu di jadwal kuliah pengguna, aplikasi menyarankan menu dan warung terdekat yang menutup kesenjangan gizi dalam anggaran yang ditentukan.
5. Pengguna dapat melihat pola mingguan dari riwayat makan dan check-in energi/fokus.

## Batasan dan Catatan Etis

- Basis data vendor pada tahap ini disiapkan manual, bukan hasil crowdsourcing otomatis.
- Estimasi gizi bersifat perkiraan berbasis pengetahuan umum model AI, bukan hasil uji laboratorium. Akurasi didokumentasikan apa adanya, tidak diklaim sempurna.
- Jadwal kuliah diinput manual oleh pengguna, tanpa integrasi otomatis ke sistem akademik kampus.
- Kobi secara sengaja tidak menonjolkan angka kalori sebagai metrik utama, melainkan kesenjangan gizi dan kesesuaian anggaran. Aplikasi ini **bukan pengganti konsultasi ahli gizi** dan tidak memberikan nasihat medis.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [docs/index.md](docs/index.md) | Ringkasan proyek dan profil kelompok |
| [docs/prd.md](docs/prd.md) | Product Requirements Document lengkap |
| [docs/architecture.md](docs/architecture.md) | Arsitektur teknis, alur data, skema data |
| [docs/pengujian.md](docs/pengujian.md) | Laporan pengujian Modul 11 dan uji kualitas ISO/IEC 25010 |
| [docs/demo-kobi.md](docs/demo-kobi.md) | Naskah demo dan catatan uji penerimaan |
| [docs/brainstorm.md](docs/brainstorm.md) | Riset kompetitor dan evolusi ide |
| [docs/lean-canvas.md](docs/lean-canvas.md) | Lean Canvas |
| [docs/canvas.md](docs/canvas.md) | Business Model Canvas |

## Tim

**Kelompok Kibo** — Departemen Teknik Elektro dan Teknologi Informasi, Fakultas Teknik, Universitas Gadjah Mada

| Nama | NIM | Peran |
|---|---|---|
| Adnan Abdul Majid (Ketua) | 24/544058/TK/60471 | Software Engineer, Cloud Engineer, AI Engineer |
| Arin Evangelica Patabang | 24/534030/TK/59182 | Project Manager, Software Engineer |
| Rida Larasati | 24/539400/TK/59821 | UI/UX Designer, Software Engineer |
