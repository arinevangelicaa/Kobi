import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keluaran mandiri (.next/standalone/server.js) untuk image Docker (Dockerfile):
  // hanya memuat dependensi yang dipakai, jadi artefak deploy jauh lebih kecil.
  output: "standalone",
  // Ada package-lock.json lain di direktori induk mesin pengembang; tanpa baris
  // ini Turbopack bisa salah menebak akar proyek.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
