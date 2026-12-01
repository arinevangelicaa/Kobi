import { denganPenangananGalat, errorResponse, requireUser } from "@/lib/api";
import { prisma } from "@/lib/db";
import { recommendationStatusSchema } from "@/lib/validation/recommendation";
import { z } from "zod";

const idSchema = z.guid();

async function handlePatch(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireUser("Anda harus login untuk mengubah status rekomendasi.");
  if (!session.ok) return session.response;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return errorResponse(404, "NOT_FOUND", "Rekomendasi tidak ditemukan.");
  }

  const body = recommendationStatusSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return errorResponse(400, "VALIDATION_ERROR", "Kirim status diterima atau diabaikan.");
  }

  const { count } = await prisma.recommendation.updateMany({
    where: { id, user_id: session.userId },
    data: { status: body.data.status },
  });
  if (count === 0) return errorResponse(404, "NOT_FOUND", "Rekomendasi tidak ditemukan.");

  return new Response(null, { status: 204 });
}

export const PATCH = denganPenangananGalat(handlePatch);
