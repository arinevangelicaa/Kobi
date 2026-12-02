# Infrastruktur AWS Kobi

> **Status pengujian (2026-12-02).** Sudah diuji di AWS sungguhan: Lightsail
> `small_3_0` (2 GB, Ubuntu 24.04, ap-southeast-1) dengan IP statis dan port
> 22/80/443; `setup-server.sh` (setelah perbaikan SIGPIPE); `deploy.sh` (build,
> migrasi, aplikasi dan Caddy sehat); sertifikat Let's Encrypt otomatis untuk
> nama `<ip-dengan-strip>.sslip.io`; seed 17 warung dan 51 menu; Amazon Nova Lite
> dari ap-southeast-1 lewat kunci API jangka panjang (`toolChoice: any` bekerja,
> 36 dari 39 baris evaluasi berhasil pada percobaan pertama). Belum diuji: workflow
> `deploy.yml` lewat GitHub Actions, pencadangan, dan pemulihan dari cadangan.

## Rancangan

Satu mesin virtual (Lightsail atau EC2) menjalankan semuanya lewat Docker Compose:

```
internet -> Caddy (80/443, HTTPS otomatis bila ada domain)
              -> app (Next.js standalone, port 3000, hanya internal)
                   -> db (PostgreSQL 16, hanya internal, volume Docker)
                   -> Amazon Bedrock (HTTPS keluar, kunci API)
```

Dipilih karena paling murah untuk proyek kuliah: tanpa RDS, tanpa load balancer,
tanpa NAT gateway. Konsekuensinya:

- Backup basis data, pembaruan OS, dan pemantauan kita urus sendiri.
- Hanya satu instance, jadi pembatas laju di memori (`lib/rate-limit.ts`) cukup
  dan tidak ada masalah banyak instance.
- Tidak ada failover: bila mesin mati, aplikasi mati sampai dinyalakan lagi.

## Biaya dan akun Free Plan

Akun AWS Free Plan memberi kredit untuk jangka terbatas, bukan layanan gratis
selamanya. Cek syarat terbarunya di konsol Billing sebelum mulai, terutama:

- masa berlaku kredit, dan apa yang terjadi saat habis (akun bisa ditutup sampai
  di-upgrade ke paket berbayar),
- layanan yang dibatasi pada Free Plan: pastikan **Lightsail/EC2** dan **Bedrock**
  (model Amazon Nova) bisa dipakai di akunmu,
- harga terbaru Lightsail dan token Nova di halaman harga AWS.

Pasang **budget alert** (Billing, Budgets) dengan batas kecil sebelum membuat
apa pun. Mesin 2 GB RAM disarankan: build Next.js di 1 GB bisa kehabisan memori
(skrip setup menambah swap 2 GB sebagai pengaman).

## Langkah

### 1. Bedrock (model AI)

1. Konsol Bedrock, region `ap-southeast-1` (Singapura) atau yang dekat:
   *Model access* atau *Model catalog*, aktifkan Amazon Nova Lite (atau Micro).
2. *API keys*: buat kunci. Untuk produksi pilih kunci berumur terbatas dan catat
   tanggal kedaluwarsanya; kunci jangka panjang boleh untuk uji coba.
3. Cek lewat `curl` (ganti nilai; jangan menempel kunci ke berkas):
   ```bash
   curl -sS -X POST \
     "https://bedrock-runtime.ap-southeast-1.amazonaws.com/model/apac.amazon.nova-lite-v1%3A0/converse" \
     -H "Authorization: Bearer $AWS_BEARER_TOKEN_BEDROCK" -H "Content-Type: application/json" \
     -d '{"messages":[{"role":"user","content":[{"text":"halo"}]}]}'
   ```
   Bila galat soal model atau region, sesuaikan `BEDROCK_MODEL_ID` (Nova sering
   hanya bisa dipanggil lewat ID *inference profile* berawalan `apac.`, `us.`,
   atau `eu.`).
4. Setelah kunci ada, ukur akurasi: `npm run eval:estimasi` (lihat `docs/eval-estimasi.csv`).

### 2. Mesin

1. Lightsail: *Create instance*, Linux/Unix, OS only, **Ubuntu 24.04**, paket 2 GB.
   (EC2: `t3.small` atau `t4g.small`, Ubuntu 24.04, disk 20 GB.)
2. Pasang IP statis dan lampirkan ke mesin (Lightsail: *Networking*, *Create static IP*).
3. Firewall: izinkan TCP 22 (batasi ke IP-mu bila bisa), 80, dan 443. Jangan buka 5432.

### 3. Siapkan server

```bash
ssh ubuntu@<IP>
curl -fsSLo setup-server.sh https://raw.githubusercontent.com/arinevangelicaa/Kobi/main/infra/aws/setup-server.sh
less setup-server.sh        # baca dulu; skrip ini berjalan sebagai root
sudo bash setup-server.sh
exit                        # login ulang agar grup docker berlaku
```

Skrip memasang Docker, Compose, git, ufw, dan swap, menambah user ke grup
`docker`, dan membuka hanya port SSH, 80, dan 443 di ufw. Catatan: port yang
dipublish Docker menembus ufw, jadi pembatasan sebenarnya ada di firewall
Lightsail/security group dan di `compose.yml` (hanya Caddy yang punya `ports:`).

### 4. Ambil kode dan isi env

```bash
sudo mkdir -p /opt/kobi && sudo chown "$USER" /opt/kobi
git clone https://github.com/arinevangelicaa/Kobi.git /opt/kobi
cd /opt/kobi
cp infra/aws/env.example infra/aws/.env
nano infra/aws/.env     # isi POSTGRES_PASSWORD (openssl rand -hex 24), AUTH_SECRET, kunci Bedrock
```

`infra/aws/.env` tidak pernah di-commit (`.env*` di `.gitignore`).

### 5. Deploy pertama

```bash
./infra/aws/deploy.sh
```

Skrip menarik kode, membangun image, menjalankan `prisma migrate deploy`, lalu
menaikkan aplikasi dan menunggu healthcheck. Buka `http://<IP>/api/health`.

Isi data awal (warung dan menu) **sekali saja**:

```bash
docker compose -f infra/aws/compose.yml --env-file infra/aws/.env run --rm migrate npx tsx prisma/seed.ts
```

### 6. Domain dan HTTPS (opsional)

Arahkan record A domain ke IP statis, isi `KOBI_DOMAIN=kobi.contoh.id` di
`infra/aws/.env`, lalu `./infra/aws/deploy.sh`. Caddy mengurus sertifikat sendiri.
Tanpa HTTPS, cookie sesi dan kata sandi melintas tanpa enkripsi: jangan dipakai
di luar uji coba.

## Pembaruan dan GitHub Actions

Manual: `ssh` ke mesin lalu `cd /opt/kobi && ./infra/aws/deploy.sh`.

Otomatis: `.github/workflows/deploy.yml` (hanya `workflow_dispatch`) menjalankan
gerbang CI lalu memanggil `deploy.sh <sha>` lewat SSH, sehingga yang naik persis
commit yang lolos gerbang. Siapkan di GitHub, environment
`production`:

| Jenis | Nama | Isi |
|---|---|---|
| Secret | `SSH_PRIVATE_KEY` | kunci privat khusus deploy (buat: `ssh-keygen -t ed25519 -f kobi-deploy`) |
| Variabel | `DEPLOY_HOST` | IP statis atau domain |
| Variabel | `DEPLOY_USER` | `ubuntu` |
| Variabel | `SSH_KNOWN_HOSTS` | keluaran `ssh-keyscan -t ed25519 <IP>` (diverifikasi manual sekali) |

Tambahkan kunci publik `kobi-deploy.pub` ke `~/.ssh/authorized_keys` di mesin.
Di environment `production`, batasi deployment branch ke `main` dan pasang
required reviewer sebelum workflow dipakai.

## Backup

Basis data ada di volume Docker `kobi_kobi-pgdata`. Cadangan harian ke berkas:

```bash
mkdir -p ~/backup
( crontab -l 2>/dev/null; echo '0 2 * * * docker compose -f /opt/kobi/infra/aws/compose.yml --env-file /opt/kobi/infra/aws/.env exec -T db pg_dump -U kobi kobi | gzip > ~/backup/kobi-$(date +\%F).sql.gz && find ~/backup -mtime +14 -delete' ) | crontab -
```

Cadangan di mesin yang sama tidak melindungi dari hilangnya mesin: salin berkala
ke tempat lain (mis. snapshot Lightsail, atau bucket S3 dengan `aws s3 cp`).
Coba pulihkan sekali (`gunzip -c berkas.sql.gz | docker compose ... exec -T db psql -U kobi kobi`)
sebelum mengandalkannya.

## Hal yang belum teruji

- Workflow `deploy.yml` (butuh secret dan variabel di environment `production`).
- Cadangan harian dan pemulihannya.
- Domain sendiri (yang diuji nama sslip.io; `KOBI_DOMAIN` cukup diganti).
- Log aplikasi memuat peringatan `DATABASE_URL tanpa SSL di produksi`. Itu wajar
  di rancangan ini (lalu lintas hanya di jaringan internal Docker), tetapi akan
  muncul tiap start.
