import type { NextAuthConfig } from "next-auth";

const PESAN_BELUM_LOGIN = "Anda harus login untuk melanjutkan.";

function cocokPath(pathname: string, dasar: string) {
  return pathname === dasar || pathname.startsWith(`${dasar}/`);
}

const HALAMAN_PUBLIK = ["/login", "/signup", "/forgot-password", "/reset-password"];
const API_PUBLIK = ["/api/auth", "/api/health"];

export type PutusanAkses = "izinkan" | "tolak-api" | "tolak-halaman";

/**
 * Menentukan nasib sebuah permintaan. Fungsi murni supaya mudah diuji.
 * Bentuk galat API sama dengan `errorResponse` di lib/api.ts.
 */
export function putusanAkses(pathname: string, sudahLogin: boolean): PutusanAkses {
  if (pathname === "/") return "izinkan";
  if (HALAMAN_PUBLIK.some((p) => cocokPath(pathname, p))) return "izinkan";
  if (API_PUBLIK.some((p) => cocokPath(pathname, p))) return "izinkan";
  if (sudahLogin) return "izinkan";
  return cocokPath(pathname, "/api") ? "tolak-api" : "tolak-halaman";
}

/**
 * Konfigurasi ringan tanpa Prisma atau argon2, dipakai proxy.ts.
 *
 * lib/auth.ts memperluas berkas ini dengan Credentials provider untuk Route
 * Handler. Pemisahan ini supaya proxy (jalan di setiap permintaan) tidak
 * ikut memuat Prisma Client dan binding native argon2.
 */
export const authConfig = {
  // Auth.js hanya mempercayai host secara otomatis di Vercel. Kobi berjalan
  // di balik reverse proxy (Caddy, infra/aws/compose.yml), jadi host harus
  // dipercaya eksplisit di sini, bukan lewat AUTH_TRUST_HOST env var yang
  // gampang lupa di-set saat provisioning.
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const putusan = putusanAkses(nextUrl.pathname, !!auth?.user);
      if (putusan === "izinkan") return true;
      // Klien fetch butuh JSON, bukan 307 ke HTML halaman login.
      if (putusan === "tolak-api") {
        return Response.json(
          { error: { code: "UNAUTHORIZED", message: PESAN_BELUM_LOGIN } },
          { status: 401 },
        );
      }
      // Halaman: alihkan ke login dengan callbackUrl berupa path relatif.
      // (Bawaan Auth.js memakai URL absolut, yang ditolak penyaring
      // lib/safe-redirect.ts dan membuat tujuan semula hilang.)
      const tujuan = `${nextUrl.pathname}${nextUrl.search}`;
      return Response.redirect(
        new URL(`/login?callbackUrl=${encodeURIComponent(tujuan)}`, nextUrl),
        307,
      );
    },
  },
  providers: [], // diisi di lib/auth.ts
} satisfies NextAuthConfig;
