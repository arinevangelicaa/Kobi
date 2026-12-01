/** Rentang protein per makan pada respons GET /api/trends/weekly. */
export type RentangProteinTren = {
  kunci: string;
  label: string;
  jumlah_checkin: number;
  rata_energi: number | null;
  rata_fokus: number | null;
  /** Minimal 2 check-in; hanya rentang ini yang boleh dibandingkan. */
  cukup_data: boolean;
};

export type TrenMingguan = {
  minggu: { mulai: string; selesai: string };
  status: "ok" | "data_kurang";
  jumlah_checkin: number;
  /** Skala 1-5, null bila belum ada check-in. */
  rata_energi: number | null;
  rata_fokus: number | null;
  per_rentang_protein: RentangProteinTren[];
  narasi: { teks: string; sumber: "model" | "template" };
  disclaimer: string;
};

/** Galat dari pemanggilan API tren, dengan kode agar UI bisa memilih tindakan. */
export class GalatTrenClient extends Error {
  readonly kode: string;
  readonly status?: number;
  /** Detik tunggu dari header Retry-After pada 429, bila ada. */
  readonly ulangiDalamDetik?: number;

  constructor(message: string, kode: string, status?: number, ulangiDalamDetik?: number) {
    super(message);
    this.name = "GalatTrenClient";
    this.kode = kode;
    this.status = status;
    this.ulangiDalamDetik = ulangiDalamDetik;
  }
}

const PESAN_SESI_HABIS = "Sesi kamu berakhir. Masuk kembali untuk melihat pola mingguan.";
const PESAN_TIDAK_TERSEDIA = "Pola mingguan sedang tidak tersedia. Coba lagi sebentar lagi.";
const PESAN_JARINGAN = "Koneksi bermasalah. Periksa jaringanmu lalu coba lagi.";
const PESAN_RESPONS_TIDAK_VALID = "Pola mingguan tidak dapat ditampilkan karena respons tidak dikenali. Coba lagi.";

function adalahObjek(nilai: unknown): nilai is Record<string, unknown> {
  return typeof nilai === "object" && nilai !== null && !Array.isArray(nilai);
}

function adalahJumlah(nilai: unknown): nilai is number {
  return typeof nilai === "number" && Number.isFinite(nilai) && nilai >= 0;
}

function adalahSkala(nilai: unknown): nilai is number {
  return typeof nilai === "number" && Number.isFinite(nilai) && nilai >= 1 && nilai <= 5;
}

function skalaAtauNull(nilai: unknown): number | null | undefined {
  if (nilai === null) return null;
  return adalahSkala(nilai) ? nilai : undefined;
}

function bacaRentang(mentah: unknown): RentangProteinTren | null {
  if (!adalahObjek(mentah)) return null;
  const { kunci, label, jumlah_checkin, cukup_data } = mentah;
  const rataEnergi = skalaAtauNull(mentah.rata_energi);
  const rataFokus = skalaAtauNull(mentah.rata_fokus);
  if (
    typeof kunci !== "string" ||
    typeof label !== "string" ||
    !adalahJumlah(jumlah_checkin) ||
    typeof cukup_data !== "boolean" ||
    rataEnergi === undefined ||
    rataFokus === undefined
  ) {
    return null;
  }
  return { kunci, label, jumlah_checkin, rata_energi: rataEnergi, rata_fokus: rataFokus, cukup_data };
}

/** Memvalidasi bentuk respons secara defensif; null bila ada yang tidak sesuai. */
export function bacaTrenMingguan(mentah: unknown): TrenMingguan | null {
  if (!adalahObjek(mentah)) return null;
  const { minggu, status, jumlah_checkin, per_rentang_protein, narasi, disclaimer } = mentah;
  const rataEnergi = skalaAtauNull(mentah.rata_energi);
  const rataFokus = skalaAtauNull(mentah.rata_fokus);

  if (!adalahObjek(minggu) || typeof minggu.mulai !== "string" || typeof minggu.selesai !== "string") return null;
  if (status !== "ok" && status !== "data_kurang") return null;
  if (!adalahJumlah(jumlah_checkin)) return null;
  if (rataEnergi === undefined || rataFokus === undefined) return null;
  if (!Array.isArray(per_rentang_protein)) return null;
  if (!adalahObjek(narasi) || typeof narasi.teks !== "string" || narasi.teks.trim() === "") return null;
  if (narasi.sumber !== "model" && narasi.sumber !== "template") return null;
  // Tanpa disclaimer, kartu tidak boleh tampil: pernyataan "bukan diagnosis medis" wajib ada.
  if (typeof disclaimer !== "string" || disclaimer.trim() === "") return null;

  const rentang: RentangProteinTren[] = [];
  for (const item of per_rentang_protein) {
    const dibaca = bacaRentang(item);
    if (!dibaca) return null;
    rentang.push(dibaca);
  }

  return {
    minggu: { mulai: minggu.mulai, selesai: minggu.selesai },
    status,
    jumlah_checkin,
    rata_energi: rataEnergi,
    rata_fokus: rataFokus,
    per_rentang_protein: rentang,
    narasi: { teks: narasi.teks, sumber: narasi.sumber },
    disclaimer,
  };
}

function bacaRetryAfter(respons: Response): number | undefined {
  const mentah = respons.headers?.get("Retry-After");
  if (!mentah) return undefined;
  const detik = Number(mentah);
  return Number.isFinite(detik) && detik > 0 ? Math.ceil(detik) : undefined;
}

/**
 * Memuat ringkasan pola mingguan. `minggu` opsional (YYYY-MM-DD, hari WIB mana
 * pun di dalam minggu yang diminta); kosong berarti minggu berjalan. Melempar
 * `GalatTrenClient`; pembatalan lewat `signal` melempar AbortError bawaan fetch.
 */
export async function muatTrenMingguan(minggu?: string, signal?: AbortSignal): Promise<TrenMingguan> {
  const query = minggu ? `?minggu=${encodeURIComponent(minggu)}` : "";
  let respons: Response;
  try {
    respons = await fetch(`/api/trends/weekly${query}`, { cache: "no-store", signal });
  } catch (galat) {
    if (galat instanceof DOMException && galat.name === "AbortError") throw galat;
    throw new GalatTrenClient(PESAN_JARINGAN, "NETWORK");
  }

  // Sesi habis: proxy mengalihkan ke /login (HTML dengan status akhir 200) atau API membalas 401.
  if (respons.status === 401 || respons.redirected) {
    throw new GalatTrenClient(PESAN_SESI_HABIS, "UNAUTHORIZED", 401);
  }

  if (respons.status === 429) {
    const detik = bacaRetryAfter(respons);
    const tunggu = detik ? ` Coba lagi sekitar ${detik} detik lagi.` : " Coba lagi sebentar lagi.";
    throw new GalatTrenClient(`Terlalu banyak permintaan.${tunggu}`, "RATE_LIMITED", 429, detik);
  }

  if (respons.status === 503) {
    throw new GalatTrenClient(PESAN_TIDAK_TERSEDIA, "UNAVAILABLE", 503);
  }

  const data: unknown = await respons.json().catch(() => null);

  if (!respons.ok) {
    const galat = adalahObjek(data) && adalahObjek(data.error) ? data.error : null;
    throw new GalatTrenClient(
      typeof galat?.message === "string" ? galat.message : "Pola mingguan tidak dapat dimuat. Coba lagi.",
      typeof galat?.code === "string" ? galat.code : `HTTP_${respons.status}`,
      respons.status,
    );
  }

  const tren = bacaTrenMingguan(data);
  if (!tren) throw new GalatTrenClient(PESAN_RESPONS_TIDAK_VALID, "INVALID_RESPONSE");
  return tren;
}
