import { describe, expect, it } from "vitest";

import { authConfig, putusanAkses } from "@/lib/auth.config";

describe("putusanAkses", () => {
  it.each([
    "/",
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/api/auth/register",
    "/api/auth/session",
    "/api/health",
  ])("%s publik bagi tamu", (path) => {
    expect(putusanAkses(path, false)).toBe("izinkan");
  });

  it("/register tidak lagi publik (tidak ada halamannya)", () => {
    expect(putusanAkses("/register", false)).toBe("tolak-halaman");
  });

  it("tamu di halaman privat dialihkan ke login", () => {
    expect(putusanAkses("/beranda", false)).toBe("tolak-halaman");
    expect(putusanAkses("/riwayat", false)).toBe("tolak-halaman");
  });

  it("tamu di API privat ditolak sebagai API", () => {
    expect(putusanAkses("/api/meals", false)).toBe("tolak-api");
    expect(putusanAkses("/api/profile", false)).toBe("tolak-api");
  });

  it("awalan yang mirip tidak ikut publik", () => {
    expect(putusanAkses("/api/authx", false)).toBe("tolak-api");
    expect(putusanAkses("/api/health-detail", false)).toBe("tolak-api");
    expect(putusanAkses("/loginx", false)).toBe("tolak-halaman");
  });

  it("pengguna login lolos ke mana saja", () => {
    expect(putusanAkses("/api/meals", true)).toBe("izinkan");
    expect(putusanAkses("/beranda", true)).toBe("izinkan");
  });
});

type Authorized = (arg: { auth: unknown; request: { nextUrl: URL } }) => unknown;
const authorized = authConfig.callbacks.authorized as unknown as Authorized;

function panggil(path: string, login: boolean) {
  return authorized({
    auth: login ? { user: { id: "u1" } } : null,
    request: { nextUrl: new URL(path, "http://localhost:3000") },
  });
}

describe("callback authorized", () => {
  it("API tanpa sesi: 401 JSON dengan bentuk errorResponse", async () => {
    const res = panggil("/api/meals", false) as Response;
    expect(res).toBeInstanceOf(Response);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      error: { code: "UNAUTHORIZED", message: expect.any(String) },
    });
  });

  it("halaman tanpa sesi: 307 ke /login dengan callbackUrl relatif", () => {
    const res = panggil("/riwayat?tanggal=2026-01-01", false) as Response;
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      `http://localhost:3000/login?callbackUrl=${encodeURIComponent("/riwayat?tanggal=2026-01-01")}`,
    );
  });

  it("rute publik dan sesi valid: true", () => {
    expect(panggil("/login", false)).toBe(true);
    expect(panggil("/api/health", false)).toBe(true);
    expect(panggil("/api/meals", true)).toBe(true);
  });
});
