# Kobi

**Project Senior Project TI**

Departemen Teknik Elektro dan Teknologi Informasi, Fakultas Teknik, Universitas Gadjah Mada

## Tautan & Dokumentasi

- **Aplikasi Live (AWS Lightsail):** [https://13-228-252-236.sslip.io/](https://13-228-252-236.sslip.io/)
- **Repositori GitHub:** [github.com/arinevangelicaa/Kobi](https://github.com/arinevangelicaa/Kobi)
- **Product Requirements Document (PRD):** [prd.md](prd.md)
- **Arsitektur Teknis:** [architecture.md](architecture.md)
- **Laporan Pengujian (Modul 11 & ISO/IEC 25010):** [pengujian.md](pengujian.md)
- **Naskah Demo & Cek Penerimaan:** [demo-kobi.md](demo-kobi.md)
- **Riset Kompetitor & Model Bisnis:** [brainstorm.md](brainstorm.md) · [lean-canvas.md](lean-canvas.md) · [canvas.md](canvas.md)

---

## Profil Kelompok

**Nama Kelompok:** Kibo

**Anggota:**

| Nama | NIM | Peran |
|---|---|---|
| Adnan Abdul Majid | 24/544058/TK/60471 | Software Engineer, Cloud Engineer, AI Engineer |
| Arin Evangelica Patabang | 24/534030/TK/59182 | Project Manager, Software Engineer |
| Rida Larasati | 24/539400/TK/59821 | UI/UX Designer, Software Engineer |

---

## Tentang Produk

### Nama Produk
Kobi

### Latar Belakang
Mahasiswa dengan kesibukan di perkuliahan sering kesulitan makan dengan gizi seimbang karena keterbatasan waktu, anggaran, dan informasi tentang tempat makan terdekat yang sesuai kebutuhan mereka.

Riset terhadap aplikasi sejenis (BeCute, Bussin, CollegeMacros, Studelicious, PlateLens) menunjukkan bahwa hampir seluruh fitur yang direncanakan sudah tersedia di pasar, namun seluruh kompetitor tersebut dibangun untuk sistem pangan negara maju: kantin dengan menu tetap, supermarket dengan barcode, dan basis data nutrisi resmi. Tidak ada kompetitor yang menangani warung, kaki lima, dan pasar tanpa label gizi atau barcode, transaksi tunai dengan harga informal, jam operasional yang tidak tetap, serta penamaan makanan lokal (contoh: "nasi kucing", "gudeg", "es teh tawar"). Celah inilah yang menjadi dasar Kobi.

### Rumusan Permasalahan
- Bagaimana merancang aplikasi berbasis AI yang membantu mahasiswa dengan jadwal kuliah padat dan anggaran terbatas untuk memahami kesenjangan gizi harian, mengingat aplikasi pelacak gizi yang ada saat ini hanya melayani sistem pangan formal dan tidak menjangkau warung serta kaki lima?
- Bagaimana memberikan rekomendasi tempat makan dan menu terdekat yang sesuai anggaran serta sela waktu luang di antara jadwal kuliah mahasiswa, menggunakan basis data vendor lokal dan layanan lokasi?

### Ide Solusi
Kobi adalah aplikasi berbasis AI yang membantu mahasiswa mencatat pola makan dalam bahasa sehari-hari, menganalisis kesenjangan gizi harian (bukan sekadar hitung kalori), dan menemukan menu bergizi dengan anggaran terbatas dari warung, kaki lima, dan pasar terdekat, disesuaikan dengan sela jadwal kuliah pengguna. Kobi memanfaatkan Amazon Bedrock untuk mengubah teks bebas menjadi estimasi gizi terstruktur, jarak garis lurus untuk rekomendasi lokasi vendor terdekat, serta basis data vendor lokal yang disiapkan manual untuk tahap MVP.

**Rancangan Fitur:**

| Fitur | Keterangan |
|---|---|
| F1 – Pencatatan makan teks bebas | Pengguna mengetik apa yang dimakan dalam bahasa sehari-hari serta dapat melihat dan menghapus catatan pada riwayat |
| F2 – Estimasi & analisis kesenjangan gizi | AI memperkirakan kandungan gizi dan membandingkan dengan kebutuhan harian |
| F3 – Basis data vendor lokal | Basis data awal 17 warung dan 51 menu di sekitar kampus UGM |
| F4 – Rekomendasi lokasi & waktu | Menyarankan menu dari warung terdekat sesuai sela waktu kuliah, anggaran, dan pilihan transportasi |
| F5 – Check-in energi & fokus | Pengguna mencatat energi/fokus setelah makan untuk melihat pola mingguan |
| S1 – Split bill & riwayat (stretch) | Pembagian tagihan makan bersama (catat manual & riwayat lintas perangkat; OCR struk dalam backlog) |

### Analisis Kompetitor

**BeCute** — Direct competitor, aplikasi pelacak nutrisi berbasis AI dengan pengenalan foto makanan. Basis data makanannya berbasis toko/supermarket berbarcode dan tidak mengenali menu warung atau kaki lima.

**Bussin** — Indirect competitor, asisten AI perencanaan belanja dan makan mahasiswa. Berasumsi pengguna memasak sendiri, tidak melayani mahasiswa yang membeli makan jadi dari warung.

**CollegeMacros** — Direct competitor, aplikasi pelacakan nutrisi khusus mahasiswa berfokus pada kantin kampus. Tidak mencakup warung/kaki lima di luar kampus dan masih berbasis hitung kalori.

Kobi membedakan diri dengan menerima input teks bebas untuk makanan warung tanpa label gizi, mencakup basis data vendor informal yang tidak dijangkau kompetitor, dan menggunakan pendekatan kesenjangan gizi (bukan hitung kalori) sebagai pertimbangan etis.
