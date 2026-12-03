import { z } from "zod";
import { detailSchema, inputSchema, summarySchema, type BillDetail, type SimpanTagihanInput } from "@/lib/validation/split-bill";

export type { BillDetail, BillSummary, SimpanTagihanInput } from "@/lib/validation/split-bill";

const detailResponse = z.object({ success: z.literal(true), bill: detailSchema });
const listResponse = z.object({
  success: z.literal(true), bills: z.array(summarySchema).max(20),
  page: z.number().int().positive(), pageSize: z.literal(20), hasMore: z.boolean(),
});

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
