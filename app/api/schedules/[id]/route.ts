import { NextResponse } from "next/server";
import { z } from "zod";

import { denganPenangananGalat, errorResponse } from "@/lib/api";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// Id bukan uuid dibalas 404 seperti "tidak ada"; tanpa ini `findUnique` pada
// kolom UUID melempar galat Prisma (P2023) dan klien menerima 500.
const idSchema = z.guid();

async function handleDelete(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return errorResponse(401, "UNAUTHORIZED", "Anda harus login untuk menghapus jadwal kuliah.");
  }

  const { id } = await params;

  if (!idSchema.safeParse(id).success) {
    return errorResponse(404, "NOT_FOUND", "Jadwal kuliah tidak ditemukan.");
  }

  // Satu pernyataan dengan user_id di filter: jadwal milik orang lain dijawab
  // 404 yang sama dengan "tidak ada", jadi keberadaan id tidak bocor.
  const { count } = await prisma.classSchedule.deleteMany({
    where: { id, user_id: userId },
  });

  if (count === 0) {
    return errorResponse(404, "NOT_FOUND", "Jadwal kuliah tidak ditemukan.");
  }

  return new NextResponse(null, { status: 204 });
}

export const DELETE = denganPenangananGalat(handleDelete);
