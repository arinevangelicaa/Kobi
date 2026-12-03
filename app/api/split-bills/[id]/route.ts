import { NextResponse } from "next/server";
import { z } from "zod";
import { denganPenangananGalat, errorResponse, requireUser } from "@/lib/api";
import { detailRiwayatTagihan } from "@/lib/services/split-bill-history";

const idTagihan = z.guid();

export const GET = denganPenangananGalat(async (_request: Request, konteks: { params: Promise<{ id: string }> }) => {
  const sesi = await requireUser();
  if (!sesi.ok) return sesi.response;

  const { id } = await konteks.params;
  const parsed = idTagihan.safeParse(id);
  const bill = parsed.success ? await detailRiwayatTagihan(sesi.userId, parsed.data) : null;
  const respons = bill
    ? NextResponse.json({ success: true, bill })
    : errorResponse(404, "NOT_FOUND", "Tagihan tidak ditemukan atau tidak dapat diakses.");
  respons.headers.set("Cache-Control", "private, no-store");
  return respons;
});
