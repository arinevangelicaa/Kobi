#!/usr/bin/env bash
# Menyiapkan mesin Ubuntu 24.04 baru (Lightsail atau EC2): Docker, Compose, git,
# swap 2 GB (build Next.js di mesin kecil butuh memori), dan firewall dasar.
#
# Jalankan sebagai root, sekali saja:
#   curl -fsSL <url-raw-berkas-ini> | sudo bash      # atau salin lalu: sudo bash setup-server.sh
#
# STATUS: BELUM DIUJI di mesin AWS sungguhan (belum ada akun yang siap).
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Jalankan sebagai root (sudo)." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y docker.io docker-compose-v2 git ufw
systemctl enable --now docker

# Swap 2 GB bila belum ada.
if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Firewall mesin: hanya SSH, HTTP, HTTPS. (Firewall Lightsail/security group
# tetap perlu dibatasi dengan cara yang sama di konsol AWS.)
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "Selesai. Lanjut ke langkah 4 di infra/aws/README.md (clone repo ke /opt/kobi)."
