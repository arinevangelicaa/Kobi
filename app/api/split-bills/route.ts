import { NextResponse } from "next/server";
import { denganPenangananGalat, errorResponse, requireUser } from "@/lib/api";
import { daftarRiwayatTagihan, simpanRiwayatTagihan } from "@/lib/services/split-bill-history";
import { inputSchema } from "@/lib/validation/split-bill";

export const POST = denganPenangananGalat(async (request: Request) => {
  const sesi = await requireUser();
  if (!sesi.ok) return sesi.response;

  const key = request.headers.get("Idempotency-Key");
  const body = inputSchema.safeParse(await request.json().catch(() => null));
  if (!key || !/^[A-Za-z0-9_-]{1,100}$/.test(key) || !body.success) {
    return errorResponse(400, "VALIDATION_ERROR", "Periksa peserta, pesanan, dan total tagihan.");
  }

  const hasil = await simpanRiwayatTagihan(sesi.userId, key, body.data);
  if (hasil.status === 409) {
    return errorResponse(409, "IDEMPOTENCY_CONFLICT", "Kunci simpan ini sudah dipakai untuk tagihan lain.");
  }
  return NextResponse.json({ success: true, bill: hasil.bill }, {
    status: hasil.status, headers: { "Cache-Control": "private, no-store" },
  });
});

export const GET = denganPenangananGalat(async (request: Request) => {
  const sesi = await requireUser();
  if (!sesi.ok) return sesi.response;

  const nilai = new URL(request.url).searchParams.get("page") ?? "1";
  const halaman = Number(nilai);
  if (!/^[1-9]\d*$/.test(nilai) || halaman > 100_000_000) {
    return errorResponse(400, "VALIDATION_ERROR", "Nomor halaman riwayat tidak valid.");
  }
  const hasil = await daftarRiwayatTagihan(sesi.userId, halaman);
  return NextResponse.json({ success: true, ...hasil }, { headers: { "Cache-Control": "private, no-store" } });
});
