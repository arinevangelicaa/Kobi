import type { ProfileUpdateInput } from "@/lib/validation/profile";
import type { ScheduleCreateInput } from "@/lib/validation/schedule";

export type ProfilUser = {
  nama: string;
  email: string;
  tanggal_lahir: string | null;
  jenis_kelamin: ProfileUpdateInput["jenis_kelamin"];
  berat_badan_kg: number | null;
  tinggi_badan_cm: number | null;
  preferensi_anggaran: number | null;
};

/** Indeks 0 untuk `hari` 1 (Senin) sampai indeks 6 untuk `hari` 7 (Minggu). */
export const NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export type Jadwal = {
  id: string;
  mata_kuliah: string;
  hari: number;
  jam_mulai: string | null;
  jam_selesai: string | null;
  lokasi_ruang: string | null;
};

export type DataProfil = {
  user: ProfilUser;
  nutrition_target: {
    protein_target_g: number;
    karbohidrat_target_g: number;
    lemak_target_g: number;
    zat_besi_target_mg: number;
    kalori_target: number;
  } | null;
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init).catch((error: unknown) => {
    if (init?.signal?.aborted) throw error;
    throw new Error("Koneksi terputus. Coba lagi.");
  });
  if (response.status === 401 || response.redirected) {
    throw new Error("Sesi berakhir. Silakan masuk kembali.");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error?.message ?? "Permintaan tidak dapat diproses. Coba lagi.");
  }
  return data;
}

export function muatProfil(signal: AbortSignal) {
  return request<DataProfil>("/api/profile", { signal, cache: "no-store" });
}

export function simpanProfil(data: ProfileUpdateInput) {
  return request<DataProfil>("/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function tambahJadwal(data: ScheduleCreateInput) {
  return request<{ success: true }>("/api/schedules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function muatJadwal(signal?: AbortSignal) {
  return request<{ schedules: Jadwal[] }>("/api/schedules", { signal, cache: "no-store" });
}

export function hapusJadwal(id: string) {
  return request<void>(`/api/schedules/${encodeURIComponent(id)}`, { method: "DELETE" });
}
