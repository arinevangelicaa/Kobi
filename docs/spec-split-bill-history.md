# Perubahan Split Bill dan History — V1

Status: kebutuhan disetujui pengguna. Frontend diimplementasikan pada branch
`codex/split-bill-history`; kontrak API di bawah adalah usulan untuk backend
Adnan. Penyimpanan online dan uji lintas perangkat belum diimplementasikan.

## Tujuan dan dasar

Melengkapi S1 pada `prd.md` dan bagian Split Bill pada `architecture.md`:
pengguna dapat menyimpan tagihan tanpa membagikannya, melihat detail lengkap,
dan mengakses history melalui akun yang sama di perangkat lain.

Keputusan pengguna:
- Simpan dan bagikan adalah tindakan terpisah.
- History menampilkan rincian item dan seluruh peserta.
- Tanpa tagihan, tampilkan tepat “Belum ada riwayat”, tanpa data contoh.
- Penyimpanan menggunakan PostgreSQL online milik tim, bukan PostgreSQL lokal.

Hanya pembuat tagihan yang wajib memiliki akun Kobi dan login untuk memakai
Split Bill dan History. Peserta lain cukup ditulis namanya, tanpa akun atau login.
Pembuat membagikan ringkasan tagihan ke kontak peserta melalui fitur berbagi.
History dimiliki akun pembuat; login akun yang sama pada perangkat lain memberi
akses ke history yang sama. Penerima ringkasan tidak mendapat akses ke history.

## Kondisi di GitHub main (53b98c5)

- `components/split-bill/flow.tsx` menghitung tagihan dan membagikan ringkasan.
  Penyimpanan hanya dilakukan setelah konfirmasi “Sudah saya kirim”.
- `history-data.ts` menyimpan ringkasan, bukan item dan seluruh peserta.
- `history.tsx` membaca localStorage dan menampilkan contoh jika kosong.
- PR #87 memisahkan hitungan dan pajak ke `lib/services/bill-split.ts`, memperbaiki aksesibilitas formulir, dan mengarahkan pengguna tanpa sesi ke login. Perubahan di branch ini memakai hitungan tersebut dan menambah opsi bagi rata di antara peserta terpilih.
- PR #90 menetapkan Makan sebagai tab awal Riwayat. Tab Makan dan Analisis tetap memakai data makanan. Daftar Split Bill memakai komponen sendiri.
- Model `BillShare` mengikat peserta ke `User`; belum mendukung peserta nama bebas.
- Endpoint penyimpanan, daftar, dan detail Split Bill belum tersedia.

## Perilaku layar

Pertahankan warna, tipografi, navigasi, dan langkah input yang sudah ada.
Perubahan berfokus pada layar hasil dan history; input nama peserta dipertahankan.

### Peserta

Pembuat ditandai sebagai “kamu”. Peserta lain ditambahkan dengan mengetik nama
seperti alur sekarang. Setiap peserta memiliki ID internal dalam tagihan;
ID ini bukan ID akun. Nama wajib diisi, maksimal 60 karakter. Nama sama boleh
dipakai oleh dua peserta berbeda; pembagian selalu mengacu ID, bukan nama.
Tidak ada pencarian akun, permintaan email, atau pendaftaran peserta.
Pengiriman ke kontak dipilih pengguna melalui menu berbagi perangkat atau
menempel ringkasan yang disalin; aplikasi tidak mengirim otomatis ke kontak.

### Hasil akhir

Tampilkan rincian hasil seperti sekarang, kemudian:
1. Tombol utama “Simpan riwayat tagihan”. Saat memproses: “Menyimpan…”, nonaktifkan
   kiriman ulang. Setelah server memastikan tersimpan: “Tagihan tersimpan”.
2. Tombol terpisah “Bagikan tagihan”, memakai share bawaan atau clipboard.
3. Akses daftar riwayat lewat navigasi bawah.

Berbagi atau menyalin ringkasan yang berhasil memicu penyimpanan otomatis.
Jika berbagi dibatalkan, draft tetap tersedia dan penyimpanan tidak dipicu.
Setelah berbagi atau menyimpan, tombol “Kembali ke awal” dapat dipakai untuk
memulai tagihan baru.

Jika simpan gagal, pertahankan isian dan hasil; tampilkan pesan serta coba lagi.
Sebutkan lokasi penyimpanan jika hanya tersimpan di browser. Sesudah sukses,
tagihan menjadi snapshot; perubahan melalui tombol kembali diperlakukan sebagai
draft baru dengan identitas simpan baru dan pemberitahuan yang jelas.

### Daftar history

- Muat data akun dari server; urutkan terbaru dahulu, 20 tagihan per halaman.
- Ringkasan: judul, waktu WIB, jumlah peserta, total, dan bagian pembuat.
- Setiap kartu memiliki “Lihat rincian”.
- Data kosong: “Belum ada riwayat” dan tautan “Buat tagihan”.
- Loading: “Memuat riwayat…”. Gangguan jaringan/server: pesan gagal dan
  “Coba lagi”; jangan menampilkan kondisi kosong untuk kegagalan.

### Detail history

Usulan rute `/riwayat/split-bill/[id]` dengan tautan kembali ke tab Split Bill.
Tampilkan:
- Judul dan waktu simpan dalam WIB.
- Seluruh item: nama, jumlah, harga satuan, subtotal, dan siapa penanggungnya.
- Semua peserta: nama, subtotal pesanan, bagian pajak, dan total bayar.
- Subtotal tagihan, tarif dan nominal pajak, serta total akhir.
- Penanda peserta pembuat (“kamu”) dan tombol bagikan ringkasan.

Data milik akun lain atau ID tidak ditemukan menampilkan tidak ditemukan.
Teks panjang membungkus; kontrol dapat digunakan lewat keyboard; status simpan
diumumkan dengan role status dan kegagalan dengan role alert.

## Usulan kontrak frontend/backend

Klien pada branch ini sudah memakai kontrak usulan. Endpoint perlu disepakati
dengan Adnan sebelum integrasi. Namespace `/api/split-bills` menangani
penyimpanan, daftar, dan rincian tagihan. Arsitektur utama masih merencanakan
`/api/receipts` untuk foto struk dan OCR, dengan padanan AWS Textract dan S3.

Semua endpoint wajib login; identitas pemilik diambil dari sesi server.
Peserta menggunakan ID internal per tagihan dan nama yang divalidasi server.
selfParticipantId menandai bagian pembuat; field ini bukan otorisasi dan tidak
mengubah pemilik tagihan yang selalu berasal dari sesi.

### POST /api/split-bills

Header `Idempotency-Key`: ID unik satu intent simpan, tetap sama ketika retry
(UUID pada browser yang mendukung, string unik cadangan dari `newId` bila tidak).
Body contoh:

```json
{
  "title": "Makan bersama",
  "selfParticipantId": "you",
  "ratePercent": 10,
  "participants": [
    { "id": "you", "name": "Arin" },
    { "id": "participant-2", "name": "Teman" }
  ],
  "items": [
    { "id": "item-1", "name": "Nasi", "quantity": 2, "unitPrice": 10000, "owner": "all" }
  ]
}
```

Server memvalidasi dan menghitung ulang memakai aturan `bill-split.ts`.
Jangan menerima total yang dipercaya langsung dari browser. Harga rupiah bulat
0–100.000.000, jumlah bulat 1–999, pajak 0–100 persen; judul/nama item maks
80 karakter, nama peserta wajib diisi maksimal 60 karakter dan disimpan sebagai
snapshot. Usulan batas 100 item dan 50 peserta.
ID item/peserta harus unik dalam satu tagihan. `owner` dapat berupa `all`,
satu ID peserta, atau daftar ID peserta yang ada, tanpa duplikat. Daftar
membagi biaya item sama rata hanya ke peserta yang dipilih. Sisa pembulatan
dibagikan sesuai urutan peserta dalam tagihan. `selfParticipantId` wajib
menunjuk satu peserta yang ada.
Pemilik tagihan tetap akun dari sesi server. Total akhir harus positif
dan berada dalam rentang penyimpanan integer yang dipakai backend.

Respons 201: `{ "success": true, "bill": BillDetail }`.
Retry identik mengembalikan tagihan yang sama (200). Simpan header key per akun
dengan constraint unik, beserta hash payload; payload berbeda dengan key sama
menghasilkan 409. Penyimpanan induk, item dan peserta dalam satu transaksi.

### GET /api/split-bills?page=1

Respons 200:

```json
{
  "success": true,
  "bills": [],
  "page": 1,
  "pageSize": 20,
  "hasMore": false
}
```

Setiap ringkasan berisi id, title, createdAt, participantCount, subtotal, tax,
total, selfSubtotal, selfTax, selfTotal. createdAt berupa ISO 8601 dari server.
Urutan deterministik createdAt turun kemudian id turun.

### GET /api/split-bills/{id}

Respons 200: `{ "success": true, "bill": BillDetail }`.
BillDetail berisi ringkasan ditambah ratePercent, selfParticipantId, items,
participants. Item berisi id, name, quantity, unitPrice, subtotal, owner.
Peserta berisi id (internal tagihan), name, subtotal, tax, total. Identitas peserta pada
snapshot harus tetap cocok dengan owner dan selfParticipantId.

Seluruh respons dibatasi ke pemilik dari sesi, tanpa cache publik.
Galat mengikuti `lib/api.ts`:
`{ "error": { "code": "...", "message": "..." } }`.
400 validasi, 401 belum login, 404 tidak ditemukan/bukan pemilik,
409 konflik key, 503 database tidak tersedia, 500 galat tak terduga.

## Pembagian kerja untuk menghindari bentrok

Usulan Arin: perubahan `components/split-bill/**`, klien API terpisah,
halaman detail dan tes frontend/kontrak; naskah penerimaan fitur.

Usulan Adnan: validasi server, route handlers, layanan simpan/baca, model dan
migrasi Prisma, penerapan ke database online AWS, tes transaksi dan otorisasi.
Model peserta perlu mendukung nama tanpa akun, terpisah dari relasi akun pemilik.
Model perlu ditinjau untuk snapshot judul/nama/pajak, peserta yang mendapat
bagian nol, serta idempotency.
Dokumen ini tidak menentukan migrasi final.

Sepakati kontrak API dan tinjau perubahan pada service hitungan bersama Adnan
sebelum menggabungkan branch. Navigasi bawah dan ikon Riwayat dipakai bersama
oleh seluruh layar, sehingga perubahan pemusatan ikon dapat ditinjau terpisah
bersama Rida.
Frontend boleh diuji dengan respons tiruan berlabel di pengujian, tetapi tidak
menampilkan data tiruan sebagai history pengguna atau keberhasilan simpan.

## Verifikasi dan kriteria selesai

- Simpan tanpa membuka dialog berbagi berhasil dan muncul di history.
- Berbagi atau menyalin ringkasan berhasil menyimpan riwayat secara otomatis.
- Simpan ulang/retry satu intent tidak menggandakan tagihan.
- Pembatalan berbagi tidak memengaruhi data atau draft.
- Muat ulang/detail mempertahankan semua item, peserta, dan nominal.
- Jumlah subtotal, pajak, dan total peserta cocok dengan tagihan; gunakan tes
  pembulatan Rp10.000 dibagi tiga dan pajak proporsional yang sudah ada.
- History baru menunjukkan “Belum ada riwayat”, tanpa contoh.
- Gagal memuat berbeda dari kosong; gagal simpan dapat dicoba lagi tanpa hilang.
- Login akun sama di perangkat/browser lain menampilkan history yang sama.
- Akun lain tidak bisa membaca tagihan melalui daftar maupun URL langsung.
- Tanpa login, pembuat diminta masuk; peserta lain cukup memiliki nama.
- Nama kosong ditolak; nama sama tetap dibedakan melalui ID internal peserta.
- Ringkasan bisa dibagikan ke kontak tanpa akun Kobi, tanpa akses ke history.
- Uji mobile, keyboard, teks panjang, loading, sesi habis dan jaringan putus.

Perintah pemeriksaan setelah dependensi tersedia: `npm run lint`,
`npm run typecheck`, `npm test`, `npm run build`.
Tes integrasi backend memakai database uji terpisah yang disediakan tim;
jangan menjalankan pengosongan data/migrasi pengembangan pada database produksi.
Uji lintas perangkat baru dapat dinyatakan lulus setelah API/database online ada.

## Batas V1

Tidak mencakup OCR sungguhan, pembayaran/status lunas, edit/hapus history,
sinkronisasi offline, atau akses tagihan oleh akun peserta lain.
History lama di localStorage hanya berisi ringkasan; rincian yang hilang tidak
dapat dipulihkan. Jangan menghapusnya diam-diam atau mengarang detail; migrasi
history lama merupakan pekerjaan terpisah.

## Status implementasi frontend

- Hasil akhir memakai API simpan melalui tombol manual dan setelah berbagi
  berhasil. Draft tetap tersedia sampai pengguna kembali ke awal. Retry
  memakai key yang sama.
- History membaca API daftar; tersedia loading, gagal, kondisi kosong,
  pagination serta rute rincian seluruh item/peserta.
- Klien memvalidasi payload dan respons, termasuk total pembagian, serta
  membatasi waktu permintaan 15 detik.
- Jika endpoint belum terpasang dan mengembalikan 404, simpan dan tampilkan
  ringkasan melalui penyimpanan browser per akun yang sudah digunakan aplikasi.
  Layar menyebutkan “Tersimpan di browser ini”. Jika API gagal karena jaringan,
  sesi, atau galat server, tampilkan galat dan pertahankan draft untuk dicoba lagi.
  Data lokal lama tetap ada di browser dan belum dimigrasikan ke daftar online.
- Backend, schema, infrastruktur dan kredensial tidak diubah. Adnan perlu
  meninjau kontrak dan mengimplementasikan endpoint sebelum fitur siap dipakai.

Verifikasi: tes klien dengan fetch tiruan dan render komponen menggunakan React,
lint dan typecheck. Build alternatif `npm run build -- --webpack` berhasil;
build bawaan Turbopack gagal membuat proses CSS di lingkungan Windows ini.
Pengujian browser pada pratinjau dengan API tiruan berhasil untuk input manual,
edit kartu item, tambah peserta, simpan, dan daftar history. Uji login, API nyata,
otorisasi backend, serta lintas perangkat tetap menjadi kriteria integrasi
yang harus dijalankan bersama tim.

## Acuan tampilan

Komponen layar dan formulir dari GitHub main dipakai sebagai dasar.
Hasil akhir menambah tindakan simpan yang terpisah dari berbagi. Kartu
riwayat mempertahankan susunan asli dan dapat dibuka untuk melihat rincian.
