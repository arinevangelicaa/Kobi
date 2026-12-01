import { afterEach, describe, expect, it, vi } from "vitest";

import { hapusJadwal, muatJadwal } from "@/lib/profile-client";

const jadwal = {
  id: "11111111-1111-4111-8111-111111111111",
  mata_kuliah: "Basis Data",
  hari: 2,
  jam_mulai: "07:30",
  jam_selesai: "09:10",
  lokasi_ruang: null,
};

function stubFetch(balasan: Response) {
  const fetchMock = vi.fn(async () => balasan);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function stubFetchGagal() {
  vi.stubGlobal("fetch", vi.fn(async () => {
    throw new TypeError("fetch failed");
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe("muatJadwal", () => {
  it("GET /api/schedules tanpa cache dan mengembalikan daftar", async () => {
    const fetchMock = stubFetch(Response.json({ schedules: [jadwal] }));
    await expect(muatJadwal()).resolves.toEqual({ schedules: [jadwal] });
    expect(fetchMock).toHaveBeenCalledWith("/api/schedules", expect.objectContaining({ cache: "no-store" }));
  });

  it("401 dijawab pesan sesi berakhir", async () => {
    stubFetch(Response.json({ error: { code: "UNAUTHORIZED", message: "x" } }, { status: 401 }));
    await expect(muatJadwal()).rejects.toThrow("Sesi berakhir. Silakan masuk kembali.");
  });

  it("memakai error.message dari API", async () => {
    stubFetch(Response.json({ error: { code: "DB_UNAVAILABLE", message: "Basis data sibuk." } }, { status: 503 }));
    await expect(muatJadwal()).rejects.toThrow("Basis data sibuk.");
  });

  it("galat jaringan menjadi pesan Indonesia yang ramah", async () => {
    stubFetchGagal();
    await expect(muatJadwal()).rejects.toThrow("Koneksi terputus. Coba lagi.");
  });
});

describe("hapusJadwal", () => {
  it("DELETE /api/schedules/{id}; 204 tanpa isi dianggap berhasil", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));
    await expect(hapusJadwal(jadwal.id)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`/api/schedules/${jadwal.id}`, { method: "DELETE" });
  });

  it("404 memakai pesan dari API", async () => {
    stubFetch(Response.json({ error: { code: "NOT_FOUND", message: "Jadwal kuliah tidak ditemukan." } }, { status: 404 }));
    await expect(hapusJadwal(jadwal.id)).rejects.toThrow("Jadwal kuliah tidak ditemukan.");
  });

  it("401 dijawab pesan sesi berakhir", async () => {
    stubFetch(new Response(null, { status: 401 }));
    await expect(hapusJadwal(jadwal.id)).rejects.toThrow("Sesi berakhir. Silakan masuk kembali.");
  });

  it("galat jaringan menjadi pesan Indonesia yang ramah", async () => {
    stubFetchGagal();
    await expect(hapusJadwal(jadwal.id)).rejects.toThrow("Koneksi terputus. Coba lagi.");
  });
});
