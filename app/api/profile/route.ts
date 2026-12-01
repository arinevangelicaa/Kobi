import { NextResponse } from "next/server";

import { denganPenangananGalat, errorResponse } from "@/lib/api";
import { auth, unstable_update } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hitungTargetGizi } from "@/lib/services/nutrition-target";
import { bentukTargetGizi, dapatkanProfil } from "@/lib/services/profile";
import { profileUpdateSchema } from "@/lib/validation/profile";

async function handleGet() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return errorResponse(401, "UNAUTHORIZED", "Anda harus login untuk mengakses profil.");
  }

  const profil = await dapatkanProfil(userId);

  if (!profil) {
    return errorResponse(404, "NOT_FOUND", "Pengguna tidak ditemukan.");
  }

  return NextResponse.json(profil);
}

async function handlePatch(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return errorResponse(401, "UNAUTHORIZED", "Anda harus login untuk mengubah profil.");
  }

  const body = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Data update profil tidak valid.",
    );
  }

  const data = parsed.data;

  // Cek apakah data fisik diubah (memicu pembuatan baris nutrition_target baru)
  const isPhysicalDataChanged =
    data.tanggal_lahir !== undefined ||
    data.jenis_kelamin !== undefined ||
    data.berat_badan_kg !== undefined ||
    data.tinggi_badan_cm !== undefined;

  // Lakukan update user
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.nama !== undefined && { nama: data.nama }),
      ...(data.tanggal_lahir !== undefined && {
        tanggal_lahir: data.tanggal_lahir ? new Date(data.tanggal_lahir) : null,
      }),
      ...(data.jenis_kelamin !== undefined && { jenis_kelamin: data.jenis_kelamin }),
      ...(data.berat_badan_kg !== undefined && { berat_badan_kg: data.berat_badan_kg }),
      ...(data.tinggi_badan_cm !== undefined && { tinggi_badan_cm: data.tinggi_badan_cm }),
      ...(data.preferensi_anggaran !== undefined && {
        preferensi_anggaran: data.preferensi_anggaran,
      }),
    },
    select: {
      id: true,
      email: true,
      nama: true,
      tanggal_lahir: true,
      jenis_kelamin: true,
      berat_badan_kg: true,
      tinggi_badan_cm: true,
      preferensi_anggaran: true,
    },
  });

  if (data.nama !== undefined) {
    // Segarkan `name` di JWT supaya sapaan di Beranda langsung memakai nama baru.
    // Gagal di sini tidak boleh menggagalkan PATCH: perubahan sudah tersimpan.
    try {
      await unstable_update({ user: { name: updatedUser.nama } });
    } catch (error) {
      console.error("Gagal menyegarkan sesi setelah mengubah nama", error);
    }
  }

  let newNutritionTarget = null;

  if (isPhysicalDataChanged) {
    // Hitung target nutrisi baru
    const targets = hitungTargetGizi({
      tanggal_lahir: updatedUser.tanggal_lahir,
      jenis_kelamin: updatedUser.jenis_kelamin,
      berat_badan_kg: updatedUser.berat_badan_kg ? Number(updatedUser.berat_badan_kg) : null,
      tinggi_badan_cm: updatedUser.tinggi_badan_cm ? Number(updatedUser.tinggi_badan_cm) : null,
    });

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const dataTarget = {
      kalori_target: targets.kalori_target,
      protein_target_g: targets.protein_target_g,
      karbohidrat_target_g: targets.karbohidrat_target_g,
      lemak_target_g: targets.lemak_target_g,
      zat_besi_target_mg: targets.zat_besi_target_mg,
    };

    // Baris target hari ini (termasuk yang dibuat otomatis saat pertama dipakai)
    // diganti, bukan ditumpuk: tanpa kolom pembeda, dua baris dengan
    // `berlaku_sejak` sama akan membuat urutan "terbaru" tidak menentu.
    newNutritionTarget = await prisma.$transaction(async (tx) => {
      const diperbarui = await tx.nutritionTarget.updateMany({
        where: { user_id: userId, berlaku_sejak: today },
        data: dataTarget,
      });
      if (diperbarui.count > 0) {
        return tx.nutritionTarget.findFirstOrThrow({
          where: { user_id: userId, berlaku_sejak: today },
        });
      }
      return tx.nutritionTarget.create({
        data: { user_id: userId, ...dataTarget, berlaku_sejak: today },
      });
    });
  } else {
    // Ambil target nutrisi aktif saat ini
    newNutritionTarget = await prisma.nutritionTarget.findFirst({
      where: { user_id: userId },
      orderBy: { berlaku_sejak: "desc" },
    });
  }

  return NextResponse.json({
    success: true,
    user: {
      ...updatedUser,
      tanggal_lahir: updatedUser.tanggal_lahir
        ? updatedUser.tanggal_lahir.toISOString().split("T")[0]
        : null,
      berat_badan_kg: updatedUser.berat_badan_kg ? Number(updatedUser.berat_badan_kg) : null,
      tinggi_badan_cm: updatedUser.tinggi_badan_cm ? Number(updatedUser.tinggi_badan_cm) : null,
    },
    nutrition_target: newNutritionTarget ? bentukTargetGizi(newNutritionTarget) : null,
  });
}

export const GET = denganPenangananGalat(handleGet);
export const PATCH = denganPenangananGalat(handlePatch);
