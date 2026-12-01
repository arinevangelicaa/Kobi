export type Lokasi = { latitude: number; longitude: number };

/**
 * Titik acuan pengganti bila izin lokasi tidak ada: sekitar pusat kampus UGM,
 * tempat warung-warung di basis data (prisma/seed.ts) berada.
 */
export const LOKASI_PUSAT_KAMPUS: Lokasi = { latitude: -7.7662, longitude: 110.3788 };

/** Galat pengambilan lokasi dengan pesan Indonesia yang siap ditampilkan. */
export class GalatLokasi extends Error {
  readonly kode: "TIDAK_DIDUKUNG" | "DITOLAK" | "TIDAK_TERSEDIA" | "HABIS_WAKTU";

  constructor(kode: GalatLokasi["kode"], message: string) {
    super(message);
    this.name = "GalatLokasi";
    this.kode = kode;
  }
}

/** Menerjemahkan galat Geolocation API (code 1, 2, 3) ke pesan Indonesia. */
export function galatDariGeolocation(code: number): GalatLokasi {
  if (code === 1) {
    return new GalatLokasi(
      "DITOLAK",
      "Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di pengaturan peramban, atau pakai titik pusat kampus.",
    );
  }
  if (code === 3) {
    return new GalatLokasi("HABIS_WAKTU", "Lokasimu terlalu lama didapat. Coba lagi, atau pakai titik pusat kampus.");
  }
  return new GalatLokasi("TIDAK_TERSEDIA", "Lokasimu belum bisa dibaca. Coba lagi, atau pakai titik pusat kampus.");
}

/** Meminta lokasi perangkat sekali jalan; selalu ditolak dengan GalatLokasi bila gagal. */
export function ambilLokasi(
  geolocation: Pick<Geolocation, "getCurrentPosition"> | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator.geolocation,
): Promise<Lokasi> {
  if (!geolocation) {
    return Promise.reject(
      new GalatLokasi("TIDAK_DIDUKUNG", "Perangkat atau peramban ini tidak mendukung lokasi. Pakai titik pusat kampus."),
    );
  }
  return new Promise((resolve, reject) => {
    // Pengaman: bila peramban tidak pernah memanggil callback (dialog izin
    // dibiarkan terbuka), layar tidak boleh terkunci selamanya.
    const pengaman = setTimeout(
      () => reject(new GalatLokasi("HABIS_WAKTU", "Lokasimu terlalu lama dibaca. Coba lagi, atau pakai titik pusat kampus.")),
      15_000,
    );
    geolocation.getCurrentPosition(
      ({ coords }) => {
        clearTimeout(pengaman);
        resolve({ latitude: coords.latitude, longitude: coords.longitude });
      },
      (galat) => {
        clearTimeout(pengaman);
        reject(galatDariGeolocation(galat.code));
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}
