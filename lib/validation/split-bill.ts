import { z } from "zod";
import { splitBill } from "@/lib/services/bill-split";
import { PESAN_NUL, tanpaNul } from "@/lib/validation/umum";

const id = z.string().min(1).max(100).refine(tanpaNul, PESAN_NUL);
const money = z.number().int().min(0).max(2_147_483_647);
const participant = z.object({ id, name: z.string().trim().min(1).max(60).refine(tanpaNul, PESAN_NUL) });
const item = z.object({
  id, name: z.string().trim().min(1).max(80).refine(tanpaNul, PESAN_NUL),
  quantity: z.number().int().min(1).max(999),
  unitPrice: z.number().int().min(0).max(100_000_000),
  owner: z.union([id, z.array(id).min(1).max(50)]),
});
const fields = {
  title: z.string().trim().min(1).max(80).refine(tanpaNul, PESAN_NUL), selfParticipantId: id,
  ratePercent: z.number().finite().min(0).max(100),
  participants: z.array(participant).min(1).max(50),
  items: z.array(item).min(1).max(100),
};
export const inputSchema = z.object(fields).superRefine((value, ctx) => {
  const ids = new Set(value.participants.map((p) => p.id));
  const total = splitBill({ items: value.items.map((i) => ({ ...i, price: i.unitPrice })), people: value.participants, ratePercent: value.ratePercent }).total;
  if (ids.size !== value.participants.length || ids.has("all")
    || new Set(value.items.map((i) => i.id)).size !== value.items.length
    || !ids.has(value.selfParticipantId)
    || value.items.some(({ owner }) => Array.isArray(owner)
      ? new Set(owner).size !== owner.length || owner.some((participantId) => !ids.has(participantId))
      : owner !== "all" && !ids.has(owner))
    || total <= 0 || total > 2_147_483_647) {
    ctx.addIssue({ code: "custom", message: "Periksa peserta, pembagian pesanan, dan total tagihan." });
  }
});
const summaryFields = {
  id, title: fields.title, createdAt: z.iso.datetime({ offset: true }),
  participantCount: z.number().int().min(1).max(50),
  subtotal: money, tax: money, total: money, selfSubtotal: money, selfTax: money, selfTotal: money,
};
export const summarySchema = z.object(summaryFields).refine((b) => b.total === b.subtotal + b.tax
  && b.selfTotal === b.selfSubtotal + b.selfTax && b.selfSubtotal <= b.subtotal
  && b.selfTax <= b.tax && b.total > 0);
export const detailSchema = z.object({
  ...summaryFields, selfParticipantId: id, ratePercent: fields.ratePercent,
  items: z.array(item.extend({ subtotal: money })).min(1).max(100),
  participants: z.array(participant.extend({ subtotal: money, tax: money, total: money })).min(1).max(50),
}).superRefine((bill, ctx) => {
  const validInput = inputSchema.safeParse(bill);
  if (!validInput.success) {
    ctx.addIssue({ code: "custom", message: "Rincian tagihan tidak valid." });
    return;
  }
  const calculated = splitBill({ items: bill.items.map((i) => ({ ...i, price: i.unitPrice })), people: bill.participants, ratePercent: bill.ratePercent });
  const self = calculated.shares.find((p) => p.id === bill.selfParticipantId)!;
  if (!summarySchema.safeParse(bill).success || bill.participantCount !== bill.participants.length
    || bill.subtotal !== calculated.subtotal || bill.tax !== calculated.tax || bill.total !== calculated.total
    || bill.selfSubtotal !== self.amount || bill.selfTax !== self.tax || bill.selfTotal !== self.total
    || bill.items.some((i) => i.subtotal !== i.quantity * i.unitPrice)
    || bill.participants.some((p, n) => p.subtotal !== calculated.shares[n].amount
      || p.tax !== calculated.shares[n].tax || p.total !== calculated.shares[n].total)) {
    ctx.addIssue({ code: "custom", message: "Rincian dan total tagihan tidak cocok." });
  }
});
export type SimpanTagihanInput = z.input<typeof inputSchema>;
export type BillSummary = z.infer<typeof summarySchema>;
export type BillDetail = z.infer<typeof detailSchema>;
