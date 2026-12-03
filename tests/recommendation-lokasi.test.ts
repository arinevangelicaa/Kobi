import { describe, expect, it, vi } from "vitest";

import { formatJarak, tautanRuteWarung } from "@/components/recommendation/format";
import { ambilLokasi, GalatLokasi, LOKASI_PUSAT_KAMPUS } from "@/components/recommendation/lokasi";
import { recommendationQuerySchema } from "@/lib/validation/recommendation";

describe("formatJarak", () => {
  it("membulatkan ke 10 m di bawah 1 km", () => {
    expect(formatJarak(447)).toBe("± 450 m");
    expect(formatJarak(0)).toBe("± 10 m");
  });

  it("memakai km dengan koma desimal id-ID di atas 1 km", () => {
    expect(formatJarak(1234)).toBe("± 1,2 km");
  });
});

it("membuka petunjuk Google Maps ke koordinat warung tanpa menyertakan asal pengguna", () => {
  const url = new URL(tautanRuteWarung("Warung Uji", { latitude: -7.7662, longitude: 110.3788 }, "jalan_kaki"));
  expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
  expect(url.searchParams.get("api")).toBe("1");
  expect(url.searchParams.get("destination")).toBe("-7.7662,110.3788");
  expect(url.searchParams.get("travelmode")).toBe("walking");
  expect(url.searchParams.has("origin")).toBe(false);
});

it("memakai nama warung saat hasil lama belum memuat koordinat", () => {
  const url = new URL(tautanRuteWarung("Warung A & B", undefined, "kendaraan"));
  expect(url.searchParams.get("destination")).toBe("Warung A & B, Yogyakarta");
  expect(url.searchParams.get("travelmode")).toBe("driving");
});

describe("ambilLokasi", () => {
  it("mengembalikan koordinat dari Geolocation API", async () => {
    const geo = {
      getCurrentPosition: vi.fn((ok: PositionCallback) =>
        ok({ coords: { latitude: -7.77, longitude: 110.37 } } as GeolocationPosition),
      ),
    };
    expect(await ambilLokasi(geo)).toEqual({ latitude: -7.77, longitude: 110.37 });
  });

  it.each([
    [1, "DITOLAK"],
    [2, "TIDAK_TERSEDIA"],
    [3, "HABIS_WAKTU"],
  ])("galat code %i menjadi %s", async (code, kode) => {
    const geo = {
      getCurrentPosition: (_ok: PositionCallback, gagal?: PositionErrorCallback | null) =>
        gagal?.({ code } as GeolocationPositionError),
    };
    const galat = await ambilLokasi(geo).catch((e: unknown) => e);
    expect(galat).toBeInstanceOf(GalatLokasi);
    expect((galat as GalatLokasi).kode).toBe(kode);
  });

  it("menolak bila Geolocation tidak didukung", async () => {
    const galat = await ambilLokasi(undefined).catch((e: unknown) => e);
    // undefined memakai nilai bawaan (navigator); di Node tidak ada, jadi tidak didukung.
    expect((galat as GalatLokasi).kode).toBe("TIDAK_DIDUKUNG");
  });
});

describe("LOKASI_PUSAT_KAMPUS", () => {
  it("lolos skema permintaan rekomendasi", () => {
    expect(
      recommendationQuerySchema.safeParse({ ...LOKASI_PUSAT_KAMPUS, batas_anggaran: 20000, sela_waktu_menit: 45 }).success,
    ).toBe(true);
  });
});
