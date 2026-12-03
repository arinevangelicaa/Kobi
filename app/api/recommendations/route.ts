import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import { denganPenangananGalat, errorResponse, requireUser } from "@/lib/api";
import { prisma } from "@/lib/db";
import { dateKeJamStr } from "@/lib/db-time";
import { logger } from "@/lib/logger";
import { dapatkanGiziHarian } from "@/lib/services/daily-nutrition";
import { dapatkanJadwal } from "@/lib/services/profile";
import {
  dapatkanRekomendasiMenu,
  hitungSelaDariJadwal,
  type MenuItemInfo,
  type VendorInfo,
} from "@/lib/services/recommendation";
import { recommendationQuerySchema } from "@/lib/validation/recommendation";

async function handlePost(request: Request) {
  // Spesifikasi (docs/architecture.md bagian 6) mewajibkan login. Diperiksa di
  // handler, bukan hanya di proxy.ts, supaya endpoint tidak terbuka bila matcher
  // middleware berubah.
  const hasil = await requireUser("Anda harus login untuk meminta rekomendasi.");
  if (!hasil.ok) return hasil.response;
  const { userId } = hasil;

  const body = await request.json().catch(() => null);
  const parsed = recommendationQuerySchema.safeParse(body);

  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Input parameter rekomendasi tidak valid.",
    );
  }

  const data = parsed.data;
  const waktuSekarang = data.waktu ? new Date(data.waktu) : new Date();

  let selaWaktuMenit: number;
  let sumberSela: "manual" | "jadwal_kuliah" | "bebas_hari_ini";
  let kelasBerikutnya: { mata_kuliah: string; jam_mulai: string } | null = null;

  if (data.sela_waktu_menit !== undefined) {
    selaWaktuMenit = data.sela_waktu_menit;
    sumberSela = "manual";
  } else {
    const jadwal = await dapatkanJadwal(userId);
    const hasilSela = hitungSelaDariJadwal(jadwal, waktuSekarang);
    if (!hasilSela.ok) {
      return errorResponse(400, hasilSela.kode, hasilSela.pesan);
    }
    selaWaktuMenit = hasilSela.sela_waktu_menit;
    sumberSela = hasilSela.sumber_sela;
    kelasBerikutnya = hasilSela.kelas_berikutnya;
  }

  // Hari = hari kalender WIB, bukan tengah malam zona waktu proses server.
  const gizi = await dapatkanGiziHarian(userId);
  const adaEstimasiMemadai =
    gizi.jumlah_catatan > gizi.jumlah_tanpa_estimasi + gizi.jumlah_keyakinan_rendah;
  const kesenjanganGizi = gizi.target && !gizi.target_perkiraan && adaEstimasiMemadai
    ? gizi.kesenjangan
    : undefined;

  // Ambil semua vendor dan menu aktif dari basis data
  const vendorsFromDb = await prisma.vendor.findMany({
    include: {
      menu_items: {
        where: { tersedia: true },
      },
    },
  });

  const vendors: VendorInfo[] = [];
  const menuItems: MenuItemInfo[] = [];

  for (const v of vendorsFromDb) {
    if (v.latitude === null || v.longitude === null) continue;

    vendors.push({
      id: v.id,
      nama_warung: v.nama_warung,
      jenis_vendor: v.jenis_vendor,
      alamat: v.alamat,
      latitude: Number(v.latitude),
      longitude: Number(v.longitude),
      jam_buka: dateKeJamStr(v.jam_buka),
      jam_tutup: dateKeJamStr(v.jam_tutup),
    });

    for (const m of v.menu_items) {
      menuItems.push({
        id: m.id,
        vendor_id: m.vendor_id,
        nama_menu: m.nama_menu,
        estimasi_harga: m.estimasi_harga,
        estimasi_kalori: m.estimasi_kalori,
        estimasi_protein_g: m.estimasi_protein_g === null ? null : Number(m.estimasi_protein_g),
        estimasi_karbohidrat_g: m.estimasi_karbohidrat_g === null ? null : Number(m.estimasi_karbohidrat_g),
        estimasi_lemak_g: m.estimasi_lemak_g === null ? null : Number(m.estimasi_lemak_g),
        sumber_gizi: m.sumber_gizi,
        tersedia: m.tersedia,
      });
    }
  }

  const lokasiPengguna = { latitude: data.latitude, longitude: data.longitude };

  const rekomendasi = dapatkanRekomendasiMenu(
    vendors,
    menuItems,
    {
      lokasiPengguna,
      batas_anggaran: data.batas_anggaran,
      sela_waktu_menit: selaWaktuMenit,
      waktuSekarang,
      kesenjanganGizi,
      transportasi: data.transportasi,
      kecepatanTempuhKmJam: data.kecepatan_km_jam,
      durasiMakanMenit: data.durasi_makan_menit ?? 25,
    },
    data.jumlah,
  );

  const denganId = rekomendasi.map((item) => ({ ...item, rekomendasi_id: randomUUID() }));
  let riwayatTersimpan = false;
  if (rekomendasi.length > 0) {
    try {
      await prisma.recommendation.createMany({
        data: denganId.map((r) => ({
          id: r.rekomendasi_id,
          user_id: userId,
          menu_item_id: r.menu_item_id,
          vendor_id: r.vendor_id,
          gizi_disasar: r.gizi_disasar,
          batas_anggaran: data.batas_anggaran,
          sela_waktu_menit: selaWaktuMenit,
          jarak_meter: r.jarak_meter,
          status: "ditampilkan",
        })),
      });
      riwayatTersimpan = true;
    } catch (e) {
      // Gagal simpan log rekomendasi tidak boleh membatalkan hasil respons ke pengguna
      logger.warn("Gagal menyimpan riwayat rekomendasi ke basis data", { galat: e });
    }
  }

  return NextResponse.json({
    success: true,
    count: rekomendasi.length,
    sela_waktu_menit: selaWaktuMenit,
    sumber_sela: sumberSela,
    kelas_berikutnya: kelasBerikutnya,
    recommendations: riwayatTersimpan
      ? denganId
      : rekomendasi.map((item) => ({ ...item, rekomendasi_id: null })),
  });
}

export const POST = denganPenangananGalat(handlePost);
