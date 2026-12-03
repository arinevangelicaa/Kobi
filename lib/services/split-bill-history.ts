import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { splitBill } from "@/lib/services/bill-split";
import { detailSchema, summarySchema, type SimpanTagihanInput } from "@/lib/validation/split-bill";

export const UKURAN_HALAMAN_TAGIHAN = 20;

type BarisTagihan = { id: string; created_at: Date; snapshot: Prisma.JsonValue };

function bacaSnapshot(baris: BarisTagihan) {
  if (!baris.snapshot || typeof baris.snapshot !== "object" || Array.isArray(baris.snapshot)) {
    throw new Error("Snapshot tagihan rusak.");
  }
  return { ...baris.snapshot, id: baris.id, createdAt: baris.created_at.toISOString() };
}

export async function simpanRiwayatTagihan(userId: string, requestKey: string, input: SimpanTagihanInput) {
  const hash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const { subtotal, tax, total, shares } = splitBill({
    items: input.items.map((item) => ({ ...item, price: item.unitPrice })),
    people: input.participants,
    ratePercent: input.ratePercent,
  });
  const pembuat = shares.find((orang) => orang.id === input.selfParticipantId)!;
  const snapshot = {
    title: input.title,
    selfParticipantId: input.selfParticipantId,
    ratePercent: input.ratePercent,
    participantCount: shares.length,
    subtotal, tax, total,
    selfSubtotal: pembuat.amount,
    selfTax: pembuat.tax,
    selfTotal: pembuat.total,
    items: input.items.map((item) => ({ ...item, subtotal: item.quantity * item.unitPrice })),
    participants: shares.map(({ id, name, amount, tax, total }) => ({ id, name, subtotal: amount, tax, total })),
  };

  // Satu insert atomik. Constraint akun dan key menangani retry yang tiba bersamaan.
  const { count } = await prisma.splitBillHistory.createMany({
    data: { user_id: userId, request_key: requestKey, input_hash: hash, snapshot },
    skipDuplicates: true,
  });
  const baris = await prisma.splitBillHistory.findUniqueOrThrow({
    where: { user_id_request_key: { user_id: userId, request_key: requestKey } },
  });
  if (baris.input_hash !== hash) return { status: 409 } as const;
  return { status: count ? 201 : 200, bill: detailSchema.parse(bacaSnapshot(baris)) } as const;
}

export async function daftarRiwayatTagihan(userId: string, halaman: number) {
  const pageSize = UKURAN_HALAMAN_TAGIHAN;
  const baris = await prisma.splitBillHistory.findMany({
    where: { user_id: userId },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    skip: (halaman - 1) * pageSize,
    take: pageSize + 1,
    select: { id: true, created_at: true, snapshot: true },
  });
  return {
    bills: baris.slice(0, pageSize).map((item) => summarySchema.parse(bacaSnapshot(item))),
    page: halaman, pageSize, hasMore: baris.length > pageSize,
  };
}

export async function detailRiwayatTagihan(userId: string, id: string) {
  const baris = await prisma.splitBillHistory.findFirst({
    where: { user_id: userId, id },
    select: { id: true, created_at: true, snapshot: true },
  });
  return baris ? detailSchema.parse(bacaSnapshot(baris)) : null;
}
