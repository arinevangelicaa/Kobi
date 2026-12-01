import { NextResponse } from "next/server";

import { denganPenangananGalat, errorResponse } from "@/lib/api";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { jamStrKeDate } from "@/lib/db-time";
import { dapatkanJadwal } from "@/lib/services/profile";
import { scheduleCreateSchema } from "@/lib/validation/schedule";

async function handleGet() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return errorResponse(401, "UNAUTHORIZED", "Anda harus login untuk melihat jadwal kuliah.");
  }

  return NextResponse.json({ schedules: await dapatkanJadwal(userId) });
}

async function handlePost(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return errorResponse(401, "UNAUTHORIZED", "Anda harus login untuk menambah jadwal kuliah.");
  }

  const body = await request.json().catch(() => null);
  const parsed = scheduleCreateSchema.safeParse(body);

  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Data jadwal kuliah tidak valid.",
    );
  }

  const data = parsed.data;

  const newSchedule = await prisma.classSchedule.create({
    data: {
      user_id: userId,
      mata_kuliah: data.mata_kuliah,
      hari: data.hari,
      jam_mulai: jamStrKeDate(data.jam_mulai),
      jam_selesai: jamStrKeDate(data.jam_selesai),
      lokasi_ruang: data.lokasi_ruang ?? null,
    },
  });

  return NextResponse.json(
    {
      success: true,
      schedule: {
        id: newSchedule.id,
        mata_kuliah: newSchedule.mata_kuliah,
        hari: newSchedule.hari,
        jam_mulai: data.jam_mulai,
        jam_selesai: data.jam_selesai,
        lokasi_ruang: newSchedule.lokasi_ruang,
      },
    },
    { status: 201 },
  );
}

export const GET = denganPenangananGalat(handleGet);
export const POST = denganPenangananGalat(handlePost);
