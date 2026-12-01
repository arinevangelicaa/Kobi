import { afterEach, describe, expect, it, vi } from "vitest";

import { GalatTrenClient, muatTrenMingguan } from "@/lib/trend-client";

const DISCLAIMER = "Ringkasan ini bukan diagnosis medis.";

function rentang(kunci: string, jumlah: number, cukup: boolean) {
  return {
    kunci,
    label: `${kunci} (label)`,
    batas_bawah_g: 0,
    batas_atas_g: 10,
    jumlah_checkin: jumlah,
    rata_energi: jumlah ? 3.2 : null,
    rata_fokus: jumlah ? 2.8 : null,
    cukup_data: cukup,
  };
}

function tren(ubah: Record<string, unknown> = {}) {
  return {
    minggu: { mulai: "2026-11-23", selesai: "2026-11-29" },
    status: "ok",
    jumlah_checkin: 6,
    jumlah_dengan_estimasi: 5,
    rata_energi: 3.4,
    rata_fokus: 3.1,
    per_rentang_protein: [rentang("rendah", 3, true), rentang("sedang", 1, false), rentang("tinggi", 0, false)],
    narasi: { teks: "Minggu ini kamu mengisi 6 check-in.", sumber: "model" },
    disclaimer: DISCLAIMER,
    ...ubah,
  };
}

function stubFetch(init: { status?: number; redirected?: boolean; body?: unknown; json?: boolean; headers?: Record<string, string> }) {
  const status = init.status ?? 200;
  const fetchMock = vi.fn(() =>
    Promise.resolve({
      status,
      ok: status >= 200 && status < 300,
      redirected: init.redirected ?? false,
      headers: new Headers(init.headers),
      json: init.json === false ? () => Promise.reject(new SyntaxError("html")) : () => Promise.resolve(init.body),
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function galatDari(janji: Promise<unknown>): Promise<GalatTrenClient> {
  try {
    await janji;
  } catch (galat) {
    expect(galat).toBeInstanceOf(GalatTrenClient);
    return galat as GalatTrenClient;
  }
  throw new Error("Seharusnya melempar galat");
}

afterEach(() => vi.unstubAllGlobals());

describe("muatTrenMingguan", () => {
  it("mengembalikan tren status ok dan memanggil endpoint tanpa query bila minggu kosong", async () => {
    const fetchMock = stubFetch({ body: tren() });
    const hasil = await muatTrenMingguan();
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("/api/trends/weekly");
    expect(hasil.status).toBe("ok");
    expect(hasil.rata_energi).toBe(3.4);
    expect(hasil.narasi).toEqual({ teks: "Minggu ini kamu mengisi 6 check-in.", sumber: "model" });
    expect(hasil.disclaimer).toBe(DISCLAIMER);
    expect(hasil.per_rentang_protein).toHaveLength(3);
    expect(hasil.per_rentang_protein[0]?.cukup_data).toBe(true);
  });

  it("menyertakan parameter minggu yang di-encode", async () => {
    const fetchMock = stubFetch({ body: tren() });
    await muatTrenMingguan("2026-11-25");
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("/api/trends/weekly?minggu=2026-11-25");
  });

  it("menerima data_kurang dengan rata-rata null", async () => {
    stubFetch({
      body: tren({
        status: "data_kurang",
        jumlah_checkin: 0,
        rata_energi: null,
        rata_fokus: null,
        narasi: { teks: "Belum cukup data.", sumber: "template" },
        per_rentang_protein: [rentang("rendah", 0, false)],
      }),
    });
    const hasil = await muatTrenMingguan();
    expect(hasil.status).toBe("data_kurang");
    expect(hasil.jumlah_checkin).toBe(0);
    expect(hasil.rata_energi).toBeNull();
    expect(hasil.narasi.sumber).toBe("template");
  });

  it("401 menjadi galat sesi habis", async () => {
    stubFetch({ status: 401, body: { error: { code: "UNAUTHORIZED", message: "x" } } });
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("UNAUTHORIZED");
    expect(galat.status).toBe(401);
  });

  it("respons yang dialihkan ke login (HTML 200) menjadi galat sesi habis", async () => {
    stubFetch({ status: 200, redirected: true, json: false });
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("UNAUTHORIZED");
  });

  it("429 memuat detik Retry-After pada pesan", async () => {
    stubFetch({
      status: 429,
      headers: { "Retry-After": "42" },
      body: { error: { code: "RATE_LIMITED", message: "x" } },
    });
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("RATE_LIMITED");
    expect(galat.status).toBe(429);
    expect(galat.ulangiDalamDetik).toBe(42);
    expect(galat.message).toContain("42 detik");
  });

  it("429 tanpa header tetap memberi pesan tunggu", async () => {
    stubFetch({ status: 429, json: false });
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("RATE_LIMITED");
    expect(galat.ulangiDalamDetik).toBeUndefined();
    expect(galat.message).toMatch(/coba lagi/i);
  });

  it("503 memberi pesan ramah", async () => {
    stubFetch({ status: 503, body: { error: { code: "DB_UNAVAILABLE", message: "Database down" } } });
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("UNAVAILABLE");
    expect(galat.status).toBe(503);
    expect(galat.message).not.toContain("Database");
  });

  it("kegagalan jaringan menjadi galat NETWORK", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))));
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("NETWORK");
    expect(galat.message).toMatch(/koneksi/i);
  });

  it("pembatalan melempar AbortError, bukan galat jaringan", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new DOMException("aborted", "AbortError"))));
    await expect(muatTrenMingguan()).rejects.toMatchObject({ name: "AbortError" });
  });

  it("galat 400 memakai pesan dari server", async () => {
    stubFetch({ status: 400, body: { error: { code: "VALIDATION_ERROR", message: "Parameter minggu tidak valid." } } });
    const galat = await galatDari(muatTrenMingguan("x"));
    expect(galat.kode).toBe("VALIDATION_ERROR");
    expect(galat.message).toBe("Parameter minggu tidak valid.");
  });

  it("500 non-JSON memakai pesan cadangan", async () => {
    stubFetch({ status: 500, json: false });
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("HTTP_500");
    expect(galat.message).toBeTruthy();
  });

  it.each([
    ["bukan JSON", undefined],
    ["bukan objek", "halo"],
    ["status tidak dikenal", tren({ status: "aneh" })],
    ["rata-rata di luar skala", tren({ rata_energi: 9 })],
    ["rentang protein bukan array", tren({ per_rentang_protein: null })],
    ["rentang protein rusak", tren({ per_rentang_protein: [{ kunci: "rendah" }] })],
    ["narasi hilang", tren({ narasi: undefined })],
    ["sumber narasi tidak dikenal", tren({ narasi: { teks: "x", sumber: "dukun" } })],
    ["disclaimer hilang", tren({ disclaimer: undefined })],
    ["jumlah check-in negatif", tren({ jumlah_checkin: -1 })],
  ])("respons 200 dengan %s ditolak sebagai INVALID_RESPONSE", async (_nama, body) => {
    stubFetch({ body });
    const galat = await galatDari(muatTrenMingguan());
    expect(galat.kode).toBe("INVALID_RESPONSE");
  });
});
