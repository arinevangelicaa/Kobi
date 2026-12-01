import { afterEach, describe, expect, it, vi } from "vitest";
import { daftarTagihan, detailTagihan, simpanTagihan, splitBillEndpointMissing } from "@/lib/split-bill-client";

const input = {
  title: "Makan bersama", selfParticipantId: "you", ratePercent: 10,
  participants: [{ id: "you", name: "Arin" }, { id: "friend", name: "Teman" }],
  items: [{ id: "i1", name: "Nasi", quantity: 2, unitPrice: 10000, owner: "all" }],
};
const summary = {
  id: "bill-1", title: input.title, createdAt: "2026-12-02T05:00:00Z",
  participantCount: 2, subtotal: 20000, tax: 2000, total: 22000,
  selfSubtotal: 10000, selfTax: 1000, selfTotal: 11000,
};
const bill = {
  ...summary, ratePercent: 10, selfParticipantId: "you",
  items: [{ ...input.items[0], subtotal: 20000 }],
  participants: input.participants.map((p) => ({ ...p, subtotal: 10000, tax: 1000, total: 11000 })),
};
function respond(body: unknown, status = 200) {
  return vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}
afterEach(() => vi.unstubAllGlobals());

describe("klien Split Bill", () => {
  it("menyimpan semua item dan peserta tanpa memerlukan akun peserta atau berbagi", async () => {
    respond({ success: true, bill }, 201);
    expect(await simpanTagihan(input, "intent-1")).toEqual(bill);
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("/api/split-bills");
    expect(JSON.parse(init!.body as string)).toEqual(input);
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("intent-1");
  });
  it("retry menggunakan key yang sama dan menerima respons replay 200", async () => {
    respond({ error: { code: "DB_UNAVAILABLE", message: "Tidak tersedia" } }, 503);
    await expect(simpanTagihan(input, "intent-1")).rejects.toMatchObject({
      status: 503,
      message: "Layanan simpan tagihan belum tersedia.",
    });
    respond({ success: true, bill });
    expect(await simpanTagihan(input, "intent-1")).toEqual(bill);
    expect(new Headers(vi.mocked(fetch).mock.calls[0][1]?.headers).get("Idempotency-Key")).toBe("intent-1");
  });
  it("membedakan history kosong dari API yang belum tersedia", async () => {
    respond({ success: true, bills: [], page: 1, pageSize: 20, hasMore: false });
    expect((await daftarTagihan()).bills).toEqual([]);
    respond({}, 404);
    await expect(daftarTagihan()).rejects.toMatchObject({ kode: "UNAVAILABLE" });
  });
  it("mengizinkan riwayat browser hanya ketika rute API simpan atau daftar belum ada", async () => {
    respond({}, 404);
    expect(await simpanTagihan(input, "intent-404").catch(splitBillEndpointMissing)).toBe(true);
    expect(await daftarTagihan().catch(splitBillEndpointMissing)).toBe(true);
    expect(await detailTagihan("missing").catch(splitBillEndpointMissing)).toBe(false);
    respond({}, 503);
    expect(await simpanTagihan(input, "intent-503").catch(splitBillEndpointMissing)).toBe(false);
    expect(await daftarTagihan().catch(splitBillEndpointMissing)).toBe(false);
  });
  it("memuat halaman kedua tanpa cache", async () => {
    respond({ success: true, bills: [summary], page: 2, pageSize: 20, hasMore: true });
    expect((await daftarTagihan(2)).bills).toEqual([summary]);
    expect(vi.mocked(fetch).mock.calls[0]).toMatchObject(["/api/split-bills?page=2", { cache: "no-store" }]);
  });
  it("membaca rincian item, peserta dan pembagian dari server", async () => {
    respond({ success: true, bill });
    expect(await detailTagihan("bill-1")).toEqual(bill);
  });
  it("404 detail berarti tidak ditemukan, bukan history kosong", async () => {
    respond({}, 404);
    await expect(detailTagihan("missing")).rejects.toMatchObject({ kode: "NOT_FOUND" });
  });
  it("401 meminta login kembali", async () => {
    respond({}, 401);
    await expect(daftarTagihan()).rejects.toMatchObject({ kode: "UNAUTHORIZED" });
  });
  it("jaringan terputus tidak dianggap sukses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(simpanTagihan(input, "intent-1")).rejects.toMatchObject({ kode: "NETWORK" });
  });
  it("meneruskan pembatalan tanpa mengubahnya menjadi galat jaringan", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("Aborted", "AbortError")));
    await expect(daftarTagihan(1, new AbortController().signal)).rejects.toMatchObject({ name: "AbortError" });
  });
  it("layanan yang terlalu lama memberi pesan retry, tanpa menyatakan tersimpan", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("Timeout", "TimeoutError")));
    await expect(simpanTagihan(input, "intent-1")).rejects.toMatchObject({ kode: "TIMEOUT" });
  });
  it("menolak detail yang totalnya tidak cocok", async () => {
    respond({ success: true, bill: { ...bill, total: 1 } });
    await expect(detailTagihan("bill-1")).rejects.toMatchObject({ kode: "INVALID_RESPONSE" });
  });
  it("menolak respons sukses yang bukan JSON kontrak", async () => {
    respond({ success: true, bills: "salah" });
    await expect(daftarTagihan()).rejects.toMatchObject({ kode: "INVALID_RESPONSE" });
  });
  it("menolak pemilik item/penanda diri yang tidak ada dan nama kosong sebelum mengirim", async () => {
    respond({ success: true, bill });
    for (const body of [
      { ...input, selfParticipantId: "missing" },
      { ...input, items: [{ ...input.items[0], owner: "missing" }] },
      { ...input, participants: [{ id: "you", name: " " }] },
    ]) await expect(simpanTagihan(body, "intent")).rejects.toMatchObject({ kode: "VALIDATION_ERROR" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
