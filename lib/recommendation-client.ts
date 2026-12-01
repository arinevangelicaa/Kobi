import { z } from "zod";

import { recommendationQuerySchema } from "@/lib/validation/recommendation";

/** Masukan permintaan rekomendasi; `jumlah` opsional (default 5 di server). */
export type InputRekomendasi = z.input<typeof recommendationQuerySchema>;

const rekomendasiSchema = z.object({
  menu_item_id: z.string(),
  vendor_id: z.string(),
  nama_warung: z.string(),
  nama_menu: z.string(),
  estimasi_harga: z.number().finite(),
  estimasi_protein_g: z.number().finite(),
  jarak_meter: z.number().finite().nonnegative(),
  waktu_tempuh_satu_arah_menit: z.number().finite(),
  total_waktu_dibutuhkan_menit: z.number().finite(),
  skor: z.number().finite(),
  gizi_disasar: z.string(),
  alasan: z.string(),
  sumber_jarak: z.enum(["rute", "estimasi"]),
});

const responsSchema = z.object({
  success: z.literal(true),
  recommendations: z.array(rekomendasiSchema),
});

export type ItemRekomendasi = z.infer<typeof rekomendasiSchema>;

export type HasilRekomendasi = { rekomendasi: ItemRekomendasi[] };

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
function pesanCadangan(status: number): string {
  if (status === 429) return "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.";
  if (status === 503) return "Layanan sedang tidak tersedia. Coba lagi sebentar lagi.";
  return "Rekomendasi belum bisa dimuat. Coba lagi.";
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

  const respons = await fetch("/api/recommendations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
  }).catch(() => {
    throw new GalatRekomendasiClient("Koneksi terputus. Periksa jaringan lalu coba lagi.", "NETWORK");
  });

  // Sesi habis: proxy mengalihkan ke /login (HTML dengan status akhir 200) atau API membalas 401.
  if (respons.status === 401 || respons.redirected) {
    throw new GalatRekomendasiClient(PESAN_SESI_HABIS, "UNAUTHORIZED", 401);
  }

  const data: unknown = await respons.json().catch(() => null);

  if (!respons.ok) {
    const galat = (data as { error?: { message?: unknown; code?: unknown } } | null)?.error;
    // Pesan dari API dipakai apa adanya; pesan cadangan hanya bila kosong atau bukan JSON.
    throw new GalatRekomendasiClient(
      typeof galat?.message === "string" && galat.message ? galat.message : pesanCadangan(respons.status),
      typeof galat?.code === "string" && galat.code ? galat.code : `HTTP_${respons.status}`,
      respons.status,
    );
  }

  const hasil = responsSchema.safeParse(data);
  if (!hasil.success) {
    throw new GalatRekomendasiClient("Respons tidak dikenali. Periksa koneksi lalu coba lagi.", "INVALID_RESPONSE");
  }
  return { rekomendasi: hasil.data.recommendations };
}
