import { afterEach, describe, expect, it, vi } from "vitest";

import { GalatMealClient, hapusCatatanMakan, simpanCatatanMakan, ulangiEstimasiMakan } from "@/lib/meal-client";

function respons(body: unknown, init: { status?: number; redirected?: boolean; json?: boolean } = {}) {
  const status = init.status ?? 200;
  return {
    status,
    ok: status >= 200 && status < 300,
    redirected: init.redirected ?? false,
    json: init.json === false ? () => Promise.reject(new SyntaxError("bukan json")) : () => Promise.resolve(body),
  };
}

function stubFetch(hasil: ReturnType<typeof respons> | Error) {
  const fetchMock = vi.fn(() => (hasil instanceof Error ? Promise.reject(hasil) : Promise.resolve(hasil)));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const meal = { id: "m1", teks_input: "nasi", estimasi: null, estimasi_tertunda: true };

afterEach(() => vi.unstubAllGlobals());

describe("meal-client", () => {
  it("mengembalikan data bila respons lengkap", async () => {
    const fetchMock = stubFetch(respons({ success: true, meal, items: [], gizi_harian: null }, { status: 201 }));
    const hasil = await simpanCatatanMakan("nasi");
    expect(hasil.meal.id).toBe("m1");
    expect(fetchMock).toHaveBeenCalledWith("/api/meals", expect.objectContaining({ method: "POST" }));
  });

  it("meneruskan status reproses tanpa_estimasi", async () => {
    stubFetch(respons({ success: true, status: "tanpa_estimasi", meal, items: [] }));
    const hasil = await ulangiEstimasiMakan("m1");
    expect(hasil.status).toBe("tanpa_estimasi");
    expect(hasil.meal.estimasi).toBeNull();
  });

  it("status 401 dianggap sesi habis", async () => {
    stubFetch(respons({ error: { code: "UNAUTHORIZED", message: "x" } }, { status: 401 }));
    await expect(simpanCatatanMakan("nasi")).rejects.toMatchObject({ kode: "UNAUTHORIZED", status: 401 });
  });

  it("respons yang dialihkan (HTML 200 halaman login) dianggap sesi habis", async () => {
    stubFetch(respons(null, { redirected: true, json: false }));
    const galat = await simpanCatatanMakan("nasi").catch((e: unknown) => e);
    expect(galat).toBeInstanceOf(GalatMealClient);
    expect((galat as GalatMealClient).kode).toBe("UNAUTHORIZED");
    expect((galat as GalatMealClient).message).toContain("Sesi kamu berakhir");
  });

  it("membawa kode dan pesan galat API, termasuk 409 ESTIMATE_IN_PROGRESS", async () => {
    stubFetch(respons({ error: { code: "ESTIMATE_IN_PROGRESS", message: "Sedang diproses." } }, { status: 409 }));
    await expect(ulangiEstimasiMakan("m1")).rejects.toMatchObject({
      kode: "ESTIMATE_IN_PROGRESS",
      status: 409,
      message: "Sedang diproses.",
    });
  });

  it("memakai pesan cadangan untuk 429 dan 503 tanpa JSON", async () => {
    stubFetch(respons(null, { status: 429, json: false }));
    await expect(simpanCatatanMakan("nasi")).rejects.toThrow(/Terlalu banyak permintaan/);
    stubFetch(respons(null, { status: 503, json: false }));
    await expect(simpanCatatanMakan("nasi")).rejects.toThrow(/tidak tersedia/);
  });

  it("memberi tahu koneksi terputus", async () => {
    stubFetch(new Error("jaringan"));
    await expect(simpanCatatanMakan("nasi")).rejects.toMatchObject({ kode: "NETWORK" });
  });

  it("menolak respons 200 yang tidak lengkap", async () => {
    stubFetch(respons({ success: true }));
    await expect(simpanCatatanMakan("nasi")).rejects.toMatchObject({ kode: "INVALID_RESPONSE" });
  });
});

describe("hapusCatatanMakan", () => {
  it("mengirim DELETE ke /api/meals/{id} dan selesai pada 204", async () => {
    const fetchMock = stubFetch(respons(null, { status: 204, json: false }));
    await expect(hapusCatatanMakan("m 1")).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith("/api/meals/m%201", { method: "DELETE" });
  });

  it("401 dan respons yang dialihkan dianggap sesi habis", async () => {
    stubFetch(respons({ error: { code: "UNAUTHORIZED", message: "x" } }, { status: 401 }));
    await expect(hapusCatatanMakan("m1")).rejects.toMatchObject({ kode: "UNAUTHORIZED", status: 401 });

    stubFetch(respons(null, { redirected: true, json: false }));
    await expect(hapusCatatanMakan("m1")).rejects.toMatchObject({ kode: "UNAUTHORIZED" });
  });

  it("membawa kode dan pesan galat API (404, 409)", async () => {
    stubFetch(respons({ error: { code: "NOT_FOUND", message: "Catatan makan tidak ditemukan." } }, { status: 404 }));
    await expect(hapusCatatanMakan("m1")).rejects.toMatchObject({ kode: "NOT_FOUND", status: 404 });

    stubFetch(respons({ error: { code: "ESTIMATE_IN_PROGRESS", message: "Sedang diproses." } }, { status: 409 }));
    await expect(hapusCatatanMakan("m1")).rejects.toMatchObject({ kode: "ESTIMATE_IN_PROGRESS", status: 409 });
  });

  it("pesan cadangan bila galat bukan JSON, dan NETWORK saat koneksi putus", async () => {
    stubFetch(respons(null, { status: 502, json: false }));
    await expect(hapusCatatanMakan("m1")).rejects.toMatchObject({ kode: "HTTP_502", message: "Catatan tidak dapat dihapus." });

    stubFetch(new TypeError("gagal"));
    await expect(hapusCatatanMakan("m1")).rejects.toMatchObject({ kode: "NETWORK" });
  });
});
