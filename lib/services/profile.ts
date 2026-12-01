/**
 * Pembacaan profil dan jadwal kuliah milik satu pengguna.
 *
 * Dipakai bersama oleh GET /api/profile, GET /api/schedules, dan halaman /profil
 * (Server Component) supaya bentuk datanya satu dan halaman tidak perlu
 * memuat ulang lewat fetch setelah dirender di server.
 */

import { prisma } from "@/lib/db";
import { dateKeJamStr } from "@/lib/db-time";

type NutritionTargetRow = NonNullable<Awaited<ReturnType<typeof prisma.nutritionTarget.findFirst>>>;

export function bentukTargetGizi(target: NutritionTargetRow) {
  return {
    id: target.id,
    kalori_target: target.kalori_target,
    protein_target_g: Number(target.protein_target_g),
    karbohidrat_target_g: Number(target.karbohidrat_target_g),
    lemak_target_g: Number(target.lemak_target_g),
    zat_besi_target_mg: Number(target.zat_besi_target_mg),
    berlaku_sejak: target.berlaku_sejak.toISOString().split("T")[0],
  };
}

/** Null bila pengguna tidak ada. */
export async function dapatkanProfil(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      nama: true,
      tanggal_lahir: true,
      jenis_kelamin: true,
      berat_badan_kg: true,
      tinggi_badan_cm: true,
      preferensi_anggaran: true,
      dibuat_pada: true,
    },
  });
  if (!user) return null;

  // Target gizi terbaru.
  const activeTarget = await prisma.nutritionTarget.findFirst({
    where: { user_id: userId },
    orderBy: { berlaku_sejak: "desc" },
  });

  return {
    user: {
      ...user,
      tanggal_lahir: user.tanggal_lahir ? user.tanggal_lahir.toISOString().split("T")[0] : null,
      berat_badan_kg: user.berat_badan_kg ? Number(user.berat_badan_kg) : null,
      tinggi_badan_cm: user.tinggi_badan_cm ? Number(user.tinggi_badan_cm) : null,
    },
    nutrition_target: activeTarget ? bentukTargetGizi(activeTarget) : null,
  };
}

export async function dapatkanJadwal(userId: string) {
  const schedules = await prisma.classSchedule.findMany({
    where: { user_id: userId },
    orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }],
  });

  return schedules.map((s) => ({
    id: s.id,
    mata_kuliah: s.mata_kuliah,
    hari: s.hari,
    jam_mulai: dateKeJamStr(s.jam_mulai),
    jam_selesai: dateKeJamStr(s.jam_selesai),
    lokasi_ruang: s.lokasi_ruang,
  }));
}
