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

# User yang menjalankan sudo boleh memakai Docker tanpa sudo (perlu login ulang).
PENGGUNA="${SUDO_USER:-ubuntu}"
if id "$PENGGUNA" >/dev/null 2>&1; then
  usermod -aG docker "$PENGGUNA"
fi

# Swap 2 GB bila belum ada (aman dijalankan ulang).
if ! swapon --show | grep -q .; then
  [ -f /swapfile ] || fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Firewall mesin: hanya SSH, HTTP, HTTPS. (Firewall Lightsail/security group
# tetap perlu dibatasi dengan cara yang sama di konsol AWS.)
# Port sshd sebenarnya (bukan asumsi 22) supaya `ufw enable` tidak mengunci SSH.
# awk tidak boleh `exit` lebih awal: sshd menerima SIGPIPE, lalu pipefail + set -e
# menghentikan skrip sebelum ufw aktif.
PORT_SSH="$(sshd -T 2>/dev/null | awk '/^port /{p=$2} END{print p}')"
ufw allow "${PORT_SSH:-22}/tcp"
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "Selesai. Login ulang SSH agar grup docker berlaku, lalu lanjut ke langkah 4 di infra/aws/README.md."
