import { z } from "zod";

import { recommendationQuerySchema } from "@/lib/validation/recommendation";

/** Masukan permintaan rekomendasi; `jumlah` opsional (default 5 di server). */
export type InputRekomendasi = z.input<typeof recommendationQuerySchema>;

const rekomendasiSchema = z.object({
  rekomendasi_id: z.guid().nullish(),
  menu_item_id: z.string(),
  vendor_id: z.string(),
  nama_warung: z.string(),
  lokasi_warung: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }).optional(),
  nama_menu: z.string(),
  estimasi_harga: z.number().finite(),
  estimasi_protein_g: z.number().finite().nullable(),
  estimasi_kalori: z.number().nonnegative().nullish(),
  estimasi_karbohidrat_g: z.number().nonnegative().nullish(),
  estimasi_lemak_g: z.number().nonnegative().nullish(),
  sumber_gizi: z.string().nullish(),
  jarak_meter: z.number().finite().nonnegative(),
  waktu_tempuh_satu_arah_menit: z.number().finite(),
  total_waktu_dibutuhkan_menit: z.number().finite(),
  skor: z.number().finite(),
  gizi_disasar: z.string(),
  alasan: z.string(),
  sumber_jarak: z.enum(["rute", "estimasi"]),
});

const sumberSelaSchema = z.enum(["manual", "jadwal_kuliah", "bebas_hari_ini"]);

const responsSchema = z.object({
  success: z.literal(true),
  recommendations: z.array(rekomendasiSchema),
  sela_waktu_menit: z.number().int().positive().optional(),
  sumber_sela: sumberSelaSchema.optional(),
  kelas_berikutnya: z
    .object({
      mata_kuliah: z.string(),
      jam_mulai: z.string(),
    })
    .nullable()
    .optional(),
});

export type ItemRekomendasi = z.infer<typeof rekomendasiSchema>;
export type SumberSela = z.infer<typeof sumberSelaSchema>;

export type HasilRekomendasi = {
  rekomendasi: ItemRekomendasi[];
  sela_waktu_menit?: number;
  sumber_sela?: SumberSela;
  kelas_berikutnya?: { mata_kuliah: string; jam_mulai: string } | null;
};

/** Galat dari pemanggilan API rekomendasi, dengan kode agar UI bisa memilih tindakan. */
export class GalatRekomendasiClient extends Error {
  readonly kode: string;
  readonly status?: number;

  constructor(message: string, kode: string, status?: number) {
    super(message);
    this.name = "GalatRekomendasiClient";
    this.kode = kode;
    this.status = status;
  }
}

const PESAN_SESI_HABIS = "Sesi kamu berakhir. Masuk kembali untuk melanjutkan.";

/** Pesan cadangan bila respons galat tidak berisi JSON (mis. halaman galat dari proxy). */
function pesanCadangan(status: number, pesanDefault: string): string {
  if (status === 429) return "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.";
  if (status === 503) return "Layanan sedang tidak tersedia. Coba lagi sebentar lagi.";
  return pesanDefault;
}

async function kirimPermintaan(path: string, init: RequestInit, pesanDefault: string): Promise<Response> {
  const respons = await fetch(path, init).catch(() => {
    throw new GalatRekomendasiClient("Koneksi terputus. Periksa jaringan lalu coba lagi.", "NETWORK");
  });

  // Proxy dapat mengalihkan sesi yang habis ke halaman login.
  if (respons.status === 401 || respons.redirected) {
    throw new GalatRekomendasiClient(PESAN_SESI_HABIS, "UNAUTHORIZED", 401);
  }

  if (!respons.ok) {
    const data = await respons.json().catch(() => null) as { error?: { message?: unknown; code?: unknown } } | null;
    const galat = data?.error;
    throw new GalatRekomendasiClient(
      typeof galat?.message === "string" && galat.message ? galat.message : pesanCadangan(respons.status, pesanDefault),
      typeof galat?.code === "string" && galat.code ? galat.code : `HTTP_${respons.status}`,
      respons.status,
    );
  }
  return respons;
}

/**
 * Meminta rekomendasi menu warung terdekat (POST /api/recommendations).
 * Selalu melempar GalatRekomendasiClient bila gagal, dengan pesan Indonesia
 * yang aman ditampilkan langsung.
 */
export async function mintaRekomendasi(input: InputRekomendasi): Promise<HasilRekomendasi> {
  const parsed = recommendationQuerySchema.safeParse(input);
  if (!parsed.success) {
    throw new GalatRekomendasiClient(
      parsed.error.issues[0]?.message ?? "Isian rekomendasi tidak valid.",
      "VALIDATION_ERROR",
      400,
    );
  }

  const respons = await kirimPermintaan("/api/recommendations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
  }, "Rekomendasi belum bisa dimuat. Coba lagi.");

  const data: unknown = await respons.json().catch(() => null);

  const hasil = responsSchema.safeParse(data);
  if (!hasil.success) {
    throw new GalatRekomendasiClient("Respons tidak dikenali. Periksa koneksi lalu coba lagi.", "INVALID_RESPONSE");
  }
  return {
    rekomendasi: hasil.data.recommendations,
    ...(hasil.data.sela_waktu_menit !== undefined ? { sela_waktu_menit: hasil.data.sela_waktu_menit } : {}),
    ...(hasil.data.sumber_sela !== undefined ? { sumber_sela: hasil.data.sumber_sela } : {}),
    ...(hasil.data.kelas_berikutnya !== undefined ? { kelas_berikutnya: hasil.data.kelas_berikutnya } : {}),
  };
}

export async function pilihRekomendasi(id: string): Promise<void> {
  const respons = await kirimPermintaan(`/api/recommendations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "diterima" }),
  }, "Pilihan belum bisa disimpan. Coba lagi.");
  if (respons.status !== 204) {
    throw new GalatRekomendasiClient("Konfirmasi pilihan belum diterima. Coba lagi.", "INVALID_RESPONSE");
  }
}
