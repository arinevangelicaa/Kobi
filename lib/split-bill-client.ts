import { z } from "zod";
import { splitBill } from "@/lib/services/bill-split";

const id = z.string().min(1).max(100);
const money = z.number().int().min(0).max(2_147_483_647);
const participant = z.object({ id, name: z.string().trim().min(1).max(60) });
const item = z.object({
  id, name: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(999),
  unitPrice: z.number().int().min(0).max(100_000_000),
  owner: z.union([id, z.array(id).min(1).max(50)]),
});
const fields = {
  title: z.string().trim().min(1).max(80), selfParticipantId: id,
  ratePercent: z.number().finite().min(0).max(100),
  participants: z.array(participant).min(1).max(50),
  items: z.array(item).min(1).max(100),
};
const inputSchema = z.object(fields).superRefine((value, ctx) => {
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
const summarySchema = z.object(summaryFields).refine((b) => b.total === b.subtotal + b.tax
  && b.selfTotal === b.selfSubtotal + b.selfTax && b.selfSubtotal <= b.subtotal
  && b.selfTax <= b.tax && b.total > 0);
const detailSchema = z.object({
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
const detailResponse = z.object({ success: z.literal(true), bill: detailSchema });
const listResponse = z.object({
  success: z.literal(true), bills: z.array(summarySchema).max(20),
  page: z.number().int().positive(), pageSize: z.literal(20), hasMore: z.boolean(),
});

export type SimpanTagihanInput = z.input<typeof inputSchema>;
export type BillSummary = z.infer<typeof summarySchema>;
export type BillDetail = z.infer<typeof detailSchema>;
export type BillPage = z.infer<typeof listResponse>;

export class GalatSplitBill extends Error {
  constructor(message: string, readonly kode: string, readonly status?: number) {
    super(message);
    this.name = "GalatSplitBill";
  }
}

export function splitBillEndpointMissing(error: unknown): boolean {
  return error instanceof GalatSplitBill && error.kode === "UNAVAILABLE" && error.status === 404;
}

async function request(path: string, init: RequestInit, detail = false): Promise<unknown> {
  let response: Response;
  try {
    const timeout = AbortSignal.timeout(15_000);
    const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    response = await fetch(path, { ...init, signal, cache: "no-store" });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new GalatSplitBill("Layanan terlalu lama merespons. Coba lagi; permintaan simpan yang sama tidak digandakan.", "TIMEOUT");
    }
    throw new GalatSplitBill("Koneksi terputus. Periksa jaringan lalu coba lagi.", "NETWORK");
  }
  if (response.status === 401 || response.redirected) {
    throw new GalatSplitBill("Sesi kamu berakhir. Masuk kembali untuk melanjutkan.", "UNAUTHORIZED", 401);
  }
  if (response.status === 404 && detail) {
    throw new GalatSplitBill("Tagihan tidak ditemukan atau tidak dapat diakses.", "NOT_FOUND", 404);
  }
  if ([404, 405, 501, 503].includes(response.status)) {
    const message = init.method === "POST"
      ? "Layanan simpan tagihan belum tersedia."
      : "Layanan riwayat belum tersedia. Coba lagi setelah layanan terhubung.";
    throw new GalatSplitBill(message, "UNAVAILABLE", response.status);
  }
  if (!response.ok) {
    throw new GalatSplitBill(response.status === 409
      ? "Permintaan simpan bertabrakan. Coba lagi atau periksa riwayat sebelum membuat tagihan baru."
      : "Tagihan belum bisa diproses. Coba lagi.", `HTTP_${response.status}`, response.status);
  }
  return response.json().catch(() => { throw new GalatSplitBill("Respons layanan tidak dikenali.", "INVALID_RESPONSE"); });
}

function parsed<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new GalatSplitBill("Respons layanan tidak dikenali.", "INVALID_RESPONSE");
  return result.data;
}

export async function simpanTagihan(input: SimpanTagihanInput, key: string): Promise<BillDetail> {
  const value = inputSchema.safeParse(input);
  if (!value.success || !key.trim()) {
    throw new GalatSplitBill("Periksa nama, harga, jumlah, peserta, dan pembagian tagihan.", "VALIDATION_ERROR");
  }
  const response = await request("/api/split-bills", {
    method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(value.data),
  });
  return parsed(detailResponse, response).bill;
}

export async function daftarTagihan(page = 1, signal?: AbortSignal): Promise<BillPage> {
  const number = Number.isSafeInteger(page) && page > 0 ? page : 1;
  return parsed(listResponse, await request(`/api/split-bills?page=${number}`, { signal }));
}

export async function detailTagihan(billId: string, signal?: AbortSignal): Promise<BillDetail> {
  return parsed(detailResponse, await request(`/api/split-bills/${encodeURIComponent(billId)}`, { signal }, true)).bill;
}
