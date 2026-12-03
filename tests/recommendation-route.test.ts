import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, dapatkanJadwal, dapatkanGiziHarian, vendorFindMany, recommendationCreateMany } = vi.hoisted(() => ({
  auth: vi.fn(),
  dapatkanJadwal: vi.fn(),
  dapatkanGiziHarian: vi.fn(),
  vendorFindMany: vi.fn(),
  recommendationCreateMany: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/services/profile", () => ({ dapatkanJadwal }));
vi.mock("@/lib/services/daily-nutrition", () => ({ dapatkanGiziHarian }));
vi.mock("@/lib/db", () => ({
  prisma: {
    vendor: { findMany: vendorFindMany },
    recommendation: { createMany: recommendationCreateMany },
  },
}));

import { POST } from "@/app/api/recommendations/route";
import RecommendationScreen from "@/components/recommendation/recommendation-screen";
import { jamStrKeDate } from "@/lib/db-time";

function postRekomendasi(body: Record<string, unknown>) {
  return POST(
    new Request("http://localhost/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        latitude: -7.7662,
        longitude: 110.3788,
        batas_anggaran: 20000,
        waktu: "2026-09-24T03:15:00.000Z", // Kamis 10:15 WIB
        ...body,
      }),
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.mockResolvedValue({ user: { id: "user-1" } });
  dapatkanGiziHarian.mockResolvedValue({ target: null, kesenjangan: [] });
  vendorFindMany.mockResolvedValue([
    {
      id: "v1",
      nama_warung: "Warung Dekat",
      jenis_vendor: "warung",
      alamat: "Jl. Kampus",
      latitude: -7.7665,
      longitude: 110.379,
      jam_buka: jamStrKeDate("08:00"),
      jam_tutup: jamStrKeDate("21:00"),
      menu_items: [
        {
          id: "m1",
          vendor_id: "v1",
          nama_menu: "Nasi Telur",
          estimasi_harga: 12000,
          estimasi_kalori: 450,
          estimasi_protein_g: 15,
          estimasi_karbohidrat_g: 55,
          estimasi_lemak_g: 0,
          sumber_gizi: "TKPI 2020",
          tersedia: true,
        },
      ],
    },
  ]);
  recommendationCreateMany.mockResolvedValue({ count: 1 });
});

describe("POST /api/recommendations dengan sela dari jadwal kuliah", () => {
  it("menolak 400 NO_SCHEDULE bila sela kosong dan user belum punya jadwal", async () => {
    dapatkanJadwal.mockResolvedValue([]);
    const res = await postRekomendasi({});
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "NO_SCHEDULE" } });
    expect(vendorFindMany).not.toHaveBeenCalled();
  });

  it("menolak 400 IN_CLASS bila saat ini sedang jam kuliah", async () => {
    dapatkanJadwal.mockResolvedValue([
      { id: "j1", mata_kuliah: "Algoritma", hari: 4, jam_mulai: "09:00", jam_selesai: "11:00", lokasi_ruang: null },
    ]);
    const res = await postRekomendasi({});
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "IN_CLASS" } });
    expect(vendorFindMany).not.toHaveBeenCalled();
  });

  it("memakai sisa waktu sebelum kelas berikutnya dan menyimpan sela ke riwayat", async () => {
    dapatkanJadwal.mockResolvedValue([
      { id: "j1", mata_kuliah: "Basis Data", hari: 4, jam_mulai: "11:15", jam_selesai: "13:00", lokasi_ruang: "E6" },
    ]);
    const res = await postRekomendasi({});
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      success: true,
      count: 1,
      sela_waktu_menit: 60,
      sumber_sela: "jadwal_kuliah",
      kelas_berikutnya: { mata_kuliah: "Basis Data", jam_mulai: "11:15" },
    });
    expect(recommendationCreateMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ user_id: "user-1", sela_waktu_menit: 60 })],
    });
  });

  it("tidak membaca jadwal bila sela_waktu_menit diisi manual", async () => {
    const res = await postRekomendasi({ sela_waktu_menit: 45 });
    expect(res.status).toBe(200);
    expect(dapatkanJadwal).not.toHaveBeenCalled();
    expect(await res.json()).toMatchObject({
      success: true,
      sela_waktu_menit: 45,
      sumber_sela: "manual",
      kelas_berikutnya: null,
      recommendations: [{ lokasi_warung: { latitude: -7.7665, longitude: 110.379 } }],
    });
  });
});

describe("RecommendationScreen opsi jadwal kuliah", () => {
  it("menampilkan pilihan radio Sesuai jadwal pada HTML awal", () => {
    const html = renderToStaticMarkup(createElement(RecommendationScreen, { punyaJadwal: true }));
    expect(html).toContain("Sesuai jadwal");
    expect(html).toContain('value="jadwal"');
  });

  it("menampilkan pilihan transportasi sebelum tombol cari", () => {
    const html = renderToStaticMarkup(createElement(RecommendationScreen));
    expect(html).toContain("Transportasi ke lokasi tujuan");
    expect(html).toContain("Naik kendaraan");
    expect(html).toContain("Jalan kaki");
    expect(html.indexOf("Transportasi ke lokasi tujuan")).toBeLessThan(html.indexOf("Cari rekomendasi"));
  });
});

it("menyaring menu berdasarkan transportasi yang dipilih", async () => {
  const [vendor] = await vendorFindMany();
  vendor.latitude = -7.7572;

  const jalan = await postRekomendasi({ sela_waktu_menit: 45, transportasi: "jalan_kaki" });
  const kendaraan = await postRekomendasi({ sela_waktu_menit: 45, transportasi: "kendaraan" });
  expect(await jalan.json()).toMatchObject({ count: 0 });
  expect(await kendaraan.json()).toMatchObject({
    count: 1,
    recommendations: [{ total_waktu_dibutuhkan_menit: 37 }],
  });
});

describe("Alasan rekomendasi menu", () => {
  const giziTerisi = {
    target: { protein_g: 60 },
    target_perkiraan: false,
    kesenjangan: [{ zat: "protein_g", kurang: 30 }],
    jumlah_catatan: 1,
    jumlah_tanpa_estimasi: 0,
    jumlah_keyakinan_rendah: 0,
  };

  it("mengirim gizi katalog dan sumbernya, termasuk nilai lemak 0 g", async () => {
    const res = await postRekomendasi({ sela_waktu_menit: 45 });
    expect(await res.json()).toMatchObject({
      recommendations: [{
        estimasi_kalori: 450,
        estimasi_protein_g: 15,
        estimasi_karbohidrat_g: 55,
        estimasi_lemak_g: 0,
        sumber_gizi: "TKPI 2020",
      }],
    });
  });

  it("menjelaskan kontribusi protein jika ada target dan catatan yang mendukung", async () => {
    dapatkanGiziHarian.mockResolvedValue(giziTerisi);
    const res = await postRekomendasi({ sela_waktu_menit: 45 });
    expect(await res.json()).toMatchObject({
      recommendations: [{
        estimasi_protein_g: 15,
        alasan: "Membantu memenuhi target protein hari ini. Estimasi 15 g per porsi.",
      }],
    });
  });

  it.each([
    { target_perkiraan: true },
    { jumlah_catatan: 0 },
    { jumlah_tanpa_estimasi: 1 },
    { jumlah_keyakinan_rendah: 1 },
    { kesenjangan: [{ zat: "protein_g", kurang: 0 }] },
  ])("memberi alasan umum saat klaim kebutuhan protein tidak didukung (%j)", async (perubahan) => {
    dapatkanGiziHarian.mockResolvedValue({ ...giziTerisi, ...perubahan });
    const res = await postRekomendasi({ sela_waktu_menit: 45 });
    expect(await res.json()).toMatchObject({
      recommendations: [{ estimasi_protein_g: 15, alasan: "Sesuai anggaran dan sela waktumu." }],
    });
  });

  it.each([
    { protein: null, alasan: "Data protein belum tersedia." },
    { protein: 0, alasan: "Sesuai anggaran dan sela waktumu." },
  ])("membedakan data protein kosong dengan 0 g (%j)", async ({ protein, alasan }) => {
    dapatkanGiziHarian.mockResolvedValue(giziTerisi);
    const [warung] = await vendorFindMany();
    warung.menu_items[0].estimasi_protein_g = protein;

    const res = await postRekomendasi({ sela_waktu_menit: 45 });
    expect(await res.json()).toMatchObject({ recommendations: [{ estimasi_protein_g: protein, alasan }] });
  });
});
