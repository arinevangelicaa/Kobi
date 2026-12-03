import { NextResponse } from "next/server";

import { denganPenangananGalat, errorResponse, requireUser } from "@/lib/api";
import { ambilKunciEstimasi } from "@/lib/rate-limit";
import { hapusCatatanMakan } from "@/lib/services/meal";
import { mealIdSchema } from "@/lib/validation/meal";

/**
 * DELETE /api/meals/{id} - menghapus satu catatan makan milik pengguna. Tanpa body.
 * Estimasi gizi dan check-in catatan itu ikut terhapus (cascade), sehingga
 * ringkasan harian dan tren mingguan tidak lagi menghitungnya.
 *
 * 204 tanpa isi bila terhapus.
 *
 * Galat:
 *   401 UNAUTHORIZED
 *   404 NOT_FOUND (tidak ada ATAU bukan milik pengguna; sengaja tidak dibedakan,
 *       termasuk id yang bukan uuid)
 *   409 ESTIMATE_IN_PROGRESS (estimasi ulang atau penghapusan catatan ini sedang
 *       berjalan; tunggu sebentar lalu coba hapus lagi)
 *   503 DB_UNAVAILABLE
 */
async function handleDelete(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const hasil = await requireUser("Anda harus login untuk menghapus catatan makan.");
  if (!hasil.ok) return hasil.response;
  const { userId } = hasil;

  const { id } = await params;
  const idValid = mealIdSchema.safeParse(id);
  if (!idValid.success) {
    return errorResponse(404, "NOT_FOUND", "Catatan makan tidak ditemukan.");
  }

  // Memakai kunci yang sama dengan estimasi ulang: menghapus saat estimasi
  // catatan itu sedang diproses akan membuat penyimpanan hasilnya gagal.
  const lepaskan = ambilKunciEstimasi(userId, idValid.data);
  if (!lepaskan) {
    return errorResponse(
      409,
      "ESTIMATE_IN_PROGRESS",
      "Catatan ini sedang diproses. Tunggu sebentar lalu coba hapus lagi.",
    );
  }

  try {
    const terhapus = await hapusCatatanMakan(userId, idValid.data);
    if (!terhapus) {
      return errorResponse(404, "NOT_FOUND", "Catatan makan tidak ditemukan.");
    }
    return new NextResponse(null, { status: 204 });
  } finally {
    lepaskan();
  }
}

export const DELETE = denganPenangananGalat(handleDelete);
