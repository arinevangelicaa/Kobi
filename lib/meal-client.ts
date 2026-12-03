import type { ItemMakanan } from "@/lib/ai/bedrock";
import type { GiziHarian } from "@/lib/services/daily-nutrition";
import type { CatatanMakanDto } from "@/lib/services/meal";

export type StatusReproses = "diproses" | "sudah_ada" | "tanpa_estimasi";

export type HasilAnalisis = {
  meal: CatatanMakanDto;
  items: ItemMakanan[];
  /** Hanya ada pada respons POST /api/meals/{id}/estimate. */
  status?: StatusReproses;
  /** Hanya ada pada respons POST /api/meals; null bila ringkasan harian gagal dihitung. */
  gizi_harian?: GiziHarian | null;
};

/** Galat dari pemanggilan API catatan makan, dengan kode agar UI bisa memilih tindakan. */
export class GalatMealClient extends Error {
  readonly kode: string;
  readonly status?: number;

  constructor(message: string, kode: string, status?: number) {
    super(message);
    this.name = "GalatMealClient";
    this.kode = kode;
    this.status = status;
  }
}

const PESAN_SESI_HABIS = "Sesi kamu berakhir. Masuk kembali untuk melanjutkan.";

/** Pesan cadangan bila respons galat tidak berisi JSON (mis. halaman galat dari proxy). */
function pesanCadangan(status: number): string {
  if (status === 429) return "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.";
  if (status === 503) return "Layanan sedang tidak tersedia. Coba lagi sebentar lagi.";
  return "Catatan tidak dapat diproses.";
}

async function postMeal(url: string, init?: RequestInit): Promise<HasilAnalisis> {
  const respons = await fetch(url, { ...init, method: "POST" }).catch(() => {
    throw new GalatMealClient("Koneksi terputus. Periksa riwayat sebelum mengirim ulang catatan.", "NETWORK");
  });

  // Sesi habis: proxy mengalihkan ke /login (HTML dengan status akhir 200) atau API membalas 401.
  if (respons.status === 401 || respons.redirected) {
    throw new GalatMealClient(PESAN_SESI_HABIS, "UNAUTHORIZED", 401);
  }

  const data = await respons.json().catch(() => null);

  if (!respons.ok) {
    throw new GalatMealClient(
      data?.error?.message ?? pesanCadangan(respons.status),
      data?.error?.code ?? `HTTP_${respons.status}`,
      respons.status,
    );
  }
  if (!data?.success || !data.meal || !Array.isArray(data.items)) {
    throw new GalatMealClient("Respons tidak lengkap. Periksa riwayat sebelum mengirim ulang catatan.", "INVALID_RESPONSE");
  }
  return data;
}

export function simpanCatatanMakan(teks_input: string) {
  return postMeal("/api/meals", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ teks_input }),
  });
}

export function ulangiEstimasiMakan(id: string) {
  return postMeal(`/api/meals/${encodeURIComponent(id)}/estimate`);
}

/** Menghapus satu catatan makan. Selesai tanpa isi bila berhasil (API membalas 204). */
export async function hapusCatatanMakan(id: string): Promise<void> {
  const respons = await fetch(`/api/meals/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {
    throw new GalatMealClient("Koneksi terputus. Periksa riwayat sebelum menghapus ulang.", "NETWORK");
  });

  if (respons.status === 401 || respons.redirected) {
    throw new GalatMealClient(PESAN_SESI_HABIS, "UNAUTHORIZED", 401);
  }
  if (respons.ok) return;

  const data = await respons.json().catch(() => null);
  throw new GalatMealClient(
    data?.error?.message ?? "Catatan tidak dapat dihapus.",
    data?.error?.code ?? `HTTP_${respons.status}`,
    respons.status,
  );
}
