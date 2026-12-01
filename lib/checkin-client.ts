export const BATAS_CATATAN_CHECKIN = 500;

/** Label skala 1-5 untuk energi dan fokus. */
export const LABEL_SKALA = ["Sangat rendah", "Rendah", "Sedang", "Tinggi", "Sangat tinggi"] as const;

export interface InputCheckin {
  meal_log_id: string;
  tingkat_energi: number;
  tingkat_fokus: number;
  catatan?: string;
}

export type HasilCheckin =
  | { status: "tersimpan" }
  | { status: "sesi_habis"; pesan: string }
  /** `muatUlang` true bila keadaan di server berbeda dari layar (mis. check-in sudah ada). */
  | { status: "gagal"; pesan: string; muatUlang: boolean };

/** Merapikan catatan opsional: kosong atau spasi saja tidak dikirim. */
export function rapikanCatatan(catatan: string | null | undefined): string | undefined {
  const bersih = catatan?.trim();
  return bersih ? bersih : undefined;
}

/**
 * Mengirim check-in. Tidak pernah melempar: semua hasil dikembalikan sebagai
 * status supaya UI tidak salah menampilkan "tersimpan". Respons yang dialihkan
 * (proxy mengirim ke /login, HTML berstatus 200) atau 401 berarti sesi habis.
 */
export async function kirimCheckin(input: InputCheckin): Promise<HasilCheckin> {
  const catatan = rapikanCatatan(input.catatan);
  let respons: Response;
  try {
    respons = await fetch("/api/checkins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, catatan }),
    });
  } catch {
    return { status: "gagal", pesan: "Koneksi bermasalah. Coba lagi.", muatUlang: false };
  }

  if (respons.status === 401 || respons.redirected) {
    return { status: "sesi_habis", pesan: "Sesi kamu berakhir. Masuk lagi untuk menyimpan check-in." };
  }

  if (!respons.ok) {
    const data = await respons.json().catch(() => null);
    return {
      status: "gagal",
      pesan: data?.error?.message ?? "Check-in gagal disimpan. Coba lagi.",
      muatUlang: respons.status === 409,
    };
  }

  // 2xx tetapi bukan JSON sukses (mis. halaman HTML) tidak boleh dianggap tersimpan.
  const data = await respons.json().catch(() => null);
  if (!data?.success) {
    return { status: "gagal", pesan: "Respons tidak dikenali. Periksa koneksi lalu coba lagi.", muatUlang: false };
  }
  return { status: "tersimpan" };
}
