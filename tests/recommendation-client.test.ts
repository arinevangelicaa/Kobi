import { afterEach, describe, expect, it, vi } from "vitest";

import { GalatRekomendasiClient, mintaRekomendasi, pilihRekomendasi } from "@/lib/recommendation-client";

const input = { latitude: -7.7634, longitude: 110.3736, batas_anggaran: 20000, sela_waktu_menit: 45 };
const rekomendasiId = "3400d508-80d4-449e-9871-90a03ffccdd2";

const item = {
  menu_item_id: "m1",
  vendor_id: "v1",
  nama_warung: "Warung Bu Tini",
  nama_menu: "Nasi ayam",
  estimasi_harga: 15000,
  estimasi_protein_g: 22,
  jarak_meter: 450,
  waktu_tempuh_satu_arah_menit: 2,
  total_waktu_dibutuhkan_menit: 29,
  skor: 0.81,
  gizi_disasar: "protein",
  alasan: "Membantu menutup kebutuhan protein.",
  sumber_jarak: "estimasi",
};

function stubFetch(balasan: Response) {
  const fetchMock = vi.fn(async () => balasan);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function galatDari(janji: Promise<unknown>) {
  try {
    await janji;
  } catch (galat) {
    expect(galat).toBeInstanceOf(GalatRekomendasiClient);
    return galat as GalatRekomendasiClient;
  }
  throw new Error("Seharusnya melempar galat");
}

function responsRedirect() {
  const respons = new Response("<html>login</html>", { status: 200, headers: { "Content-Type": "text/html" } });
  Object.defineProperty(respons, "redirected", { value: true });
  return respons;
}

afterEach(() => vi.unstubAllGlobals());

describe("mintaRekomendasi", () => {
  it("mengirim POST JSON dan mengembalikan daftar rekomendasi", async () => {
    const fetchMock = stubFetch(Response.json({ success: true, count: 1, recommendations: [item] }));
    const hasil = await mintaRekomendasi(input);

    expect(hasil.rekomendasi).toEqual([item]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/recommendations");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toMatchObject(input);
  });

  it("menerima daftar kosong", async () => {
    stubFetch(Response.json({ success: true, count: 0, recommendations: [] }));
    expect((await mintaRekomendasi(input)).rekomendasi).toEqual([]);
  });

  it("menerima hasil tanpa data protein", async () => {
    const tanpaProtein = { ...item, estimasi_protein_g: null, alasan: "Data protein belum tersedia." };
    stubFetch(Response.json({ success: true, recommendations: [tanpaProtein] }));
    expect((await mintaRekomendasi(input)).rekomendasi).toEqual([tanpaProtein]);
  });

  it("mempertahankan nol dan null dari data gizi katalog", async () => {
    const dataGizi = {
      ...item,
      estimasi_kalori: 400,
      estimasi_karbohidrat_g: null,
      estimasi_lemak_g: 0,
      sumber_gizi: "TKPI 2020",
    };
    stubFetch(Response.json({ success: true, recommendations: [dataGizi] }));
    expect((await mintaRekomendasi(input)).rekomendasi).toEqual([dataGizi]);
  });

  it("menerima ID riwayat yang tersimpan dan hasil yang belum tersimpan", async () => {
    const tersimpan = { ...item, rekomendasi_id: rekomendasiId };
    const belumTersimpan = { ...item, rekomendasi_id: null };
    stubFetch(Response.json({ success: true, recommendations: [tersimpan, belumTersimpan] }));
    expect((await mintaRekomendasi(input)).rekomendasi).toEqual([tersimpan, belumTersimpan]);
  });

  it("mengizinkan permintaan tanpa sela_waktu_menit dan membaca info jadwal kuliah", async () => {
    const fetchMock = stubFetch(
      Response.json({
        success: true,
        count: 1,
        sela_waktu_menit: 75,
        sumber_sela: "jadwal_kuliah",
        kelas_berikutnya: { mata_kuliah: "Basis Data", jam_mulai: "11:15" },
        recommendations: [item],
      }),
    );
    const hasil = await mintaRekomendasi({ latitude: input.latitude, longitude: input.longitude, batas_anggaran: 20000 });
    expect(hasil).toEqual({
      rekomendasi: [item],
      sela_waktu_menit: 75,
      sumber_sela: "jadwal_kuliah",
      kelas_berikutnya: { mata_kuliah: "Basis Data", jam_mulai: "11:15" },
    });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).not.toHaveProperty("sela_waktu_menit");
  });

  it("menolak masukan tidak valid tanpa memanggil jaringan", async () => {
    const fetchMock = stubFetch(Response.json({}));
    const galat = await galatDari(mintaRekomendasi({ ...input, batas_anggaran: 500 }));
    expect(galat.kode).toBe("VALIDATION_ERROR");
    expect(galat.message).toBe("Batas anggaran minimal Rp1.000");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("memakai pesan API pada 400", async () => {
    stubFetch(
      Response.json({ error: { code: "VALIDATION_ERROR", message: "Sela waktu minimal 5 menit" } }, { status: 400 }),
    );
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat).toMatchObject({ kode: "VALIDATION_ERROR", status: 400, message: "Sela waktu minimal 5 menit" });
  });

  it("401 berarti sesi habis", async () => {
    stubFetch(Response.json({ error: { code: "UNAUTHORIZED", message: "x" } }, { status: 401 }));
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat).toMatchObject({ kode: "UNAUTHORIZED", status: 401 });
    expect(galat.message).toMatch(/Sesi kamu berakhir/);
  });

  it("respons yang dialihkan ke login berarti sesi habis, bukan sukses", async () => {
    stubFetch(responsRedirect());
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat.kode).toBe("UNAUTHORIZED");
  });

  it("429 memakai pesan cadangan bila tubuh bukan JSON", async () => {
    stubFetch(new Response("slow down", { status: 429 }));
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat).toMatchObject({ kode: "HTTP_429", status: 429 });
    expect(galat.message).toBe("Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.");
  });

  it("503 memakai pesan Indonesia yang ramah", async () => {
    stubFetch(new Response("<html>bad gateway</html>", { status: 503 }));
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat).toMatchObject({ kode: "HTTP_503", status: 503 });
    expect(galat.message).toBe("Layanan sedang tidak tersedia. Coba lagi sebentar lagi.");
  });

  it("503 dari API membawa kodenya", async () => {
    stubFetch(
      Response.json(
        { error: { code: "DB_UNAVAILABLE", message: "Layanan sedang tidak tersedia, coba lagi sebentar lagi." } },
        { status: 503 },
      ),
    );
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat.kode).toBe("DB_UNAVAILABLE");
  });

  it("galat jaringan menjadi NETWORK", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat.kode).toBe("NETWORK");
    expect(galat.message).toMatch(/Koneksi terputus/);
  });

  it("tubuh sukses yang bukan JSON ditolak", async () => {
    stubFetch(new Response("<html>ok</html>", { status: 200 }));
    const galat = await galatDari(mintaRekomendasi(input));
    expect(galat.kode).toBe("INVALID_RESPONSE");
  });

  it("tubuh sukses dengan bentuk salah ditolak", async () => {
    stubFetch(Response.json({ success: true, recommendations: [{ nama_menu: "Nasi" }] }));
    expect((await galatDari(mintaRekomendasi(input))).kode).toBe("INVALID_RESPONSE");
    stubFetch(Response.json({ success: true }));
    expect((await galatDari(mintaRekomendasi(input))).kode).toBe("INVALID_RESPONSE");
    stubFetch(Response.json({ success: true, recommendations: [{ ...item, sumber_jarak: "gps" }] }));
    expect((await galatDari(mintaRekomendasi(input))).kode).toBe("INVALID_RESPONSE");
  });
});

describe("pilihRekomendasi", () => {
  it("menyimpan status diterima memakai ID rekomendasi dan menerima 204", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));
    await expect(pilihRekomendasi(rekomendasiId)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`/api/recommendations/${rekomendasiId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "diterima" }),
    });
  });

  it("meneruskan pesan galat simpan serta mengenali sesi habis", async () => {
    stubFetch(Response.json({ error: { code: "NOT_FOUND", message: "Rekomendasi tidak ditemukan." } }, { status: 404 }));
    expect(await galatDari(pilihRekomendasi(rekomendasiId))).toMatchObject({ kode: "NOT_FOUND", status: 404 });
    stubFetch(responsRedirect());
    expect(await galatDari(pilihRekomendasi(rekomendasiId))).toMatchObject({ kode: "UNAUTHORIZED", status: 401 });
  });

  it("menolak respons sukses yang tidak sesuai kontrak", async () => {
    stubFetch(Response.json({}));
    expect(await galatDari(pilihRekomendasi(rekomendasiId))).toMatchObject({ kode: "INVALID_RESPONSE" });
  });
});
