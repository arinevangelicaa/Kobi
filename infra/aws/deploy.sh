#!/usr/bin/env bash
# Deploy di mesin produksi: tarik kode terbaru, bangun image, jalankan migrasi,
# lalu ganti kontainer aplikasi. Jalankan dari mana saja (skrip memindah ke akar repo).
#
#   ./infra/aws/deploy.sh
#
# Migrasi (`prisma migrate deploy`) berjalan sebelum aplikasi baru naik, jadi
# migrasi harus kompatibel mundur dengan versi yang sedang berjalan (tambah
# kolom/tabel dulu, hapus belakangan). Seed tidak dijalankan di sini.
#
# STATUS: BELUM DIUJI di mesin AWS sungguhan. Alur compose-nya sudah diuji lokal
# dengan podman-compose (db, migrate, app sehat; daftar pengguna berhasil).
set -euo pipefail

cd "$(dirname "$0")/../.."

ENV_FILE="infra/aws/.env"
if [ ! -f "$ENV_FILE" ]; then
  echo "$ENV_FILE tidak ada. Salin dari infra/aws/env.example dan isi nilainya." >&2
  exit 1
fi

git pull --ff-only

COMPOSE=(docker compose -f infra/aws/compose.yml --env-file "$ENV_FILE")

"${COMPOSE[@]}" build
"${COMPOSE[@]}" up -d --remove-orphans

# Tunggu aplikasi sehat (healthcheck compose) sebelum menyatakan berhasil.
for _ in $(seq 1 30); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$("${COMPOSE[@]}" ps -q app)" 2>/dev/null || echo starting)"
  if [ "$status" = "healthy" ]; then
    echo "Deploy berhasil: aplikasi sehat."
    docker image prune -f >/dev/null
    exit 0
  fi
  sleep 5
done

echo "Aplikasi belum sehat setelah 150 detik. Cek: ${COMPOSE[*]} logs app" >&2
exit 1
