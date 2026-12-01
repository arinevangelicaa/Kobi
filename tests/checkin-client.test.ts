import { afterEach, describe, expect, it, vi } from "vitest";

import { checkinCreateSchema } from "@/lib/validation/checkin";
import { kirimCheckin, LABEL_SKALA, rapikanCatatan } from "@/lib/checkin-client";

const input = { meal_log_id: "0b1d3f5a-1c2d-4e3f-8a9b-0c1d2e3f4a5b", tingkat_energi: 4, tingkat_fokus: 2 };

function stubFetch(init: { status?: number; redirected?: boolean; body?: unknown; json?: boolean }) {
  const status = init.status ?? 200;
  const fetchMock = vi.fn(() =>
    Promise.resolve({
      status,
      ok: status >= 200 && status < 300,
      redirected: init.redirected ?? false,
      json: init.json === false ? () => Promise.reject(new SyntaxError("html")) : () => Promise.resolve(init.body),
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("kirimCheckin", () => {
  it("tersimpan pada 201 sukses dan mengirim catatan yang dirapikan", async () => {
    const fetchMock = stubFetch({ status: 201, body: { success: true } });
    expect(await kirimCheckin({ ...input, catatan: "  lumayan segar  " })).toEqual({ status: "tersimpan" });
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.catatan).toBe("lumayan segar");
    expect(checkinCreateSchema.safeParse(body).success).toBe(true);
  });

  it("tidak mengirim catatan kosong", async () => {
    const fetchMock = stubFetch({ status: 201, body: { success: true } });
    await kirimCheckin({ ...input, catatan: "   " });
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).not.toHaveProperty("catatan");
  });

  it("HTML 200 hasil redirect ke login bukan sukses", async () => {
    stubFetch({ status: 200, redirected: true, json: false });
    expect((await kirimCheckin(input)).status).toBe("sesi_habis");
  });

  it("401 dianggap sesi habis", async () => {
    stubFetch({ status: 401, body: { error: { code: "UNAUTHORIZED", message: "x" } } });
    expect((await kirimCheckin(input)).status).toBe("sesi_habis");
  });

  it("200 non-JSON tanpa redirect tetap tidak dianggap tersimpan", async () => {
    stubFetch({ status: 200, json: false });
    expect((await kirimCheckin(input)).status).toBe("gagal");
  });

  it("409 meminta muat ulang dan membawa pesan API", async () => {
    stubFetch({ status: 409, body: { error: { code: "CHECKIN_EXISTS", message: "Sudah ada." } } });
    expect(await kirimCheckin(input)).toEqual({ status: "gagal", pesan: "Sudah ada.", muatUlang: true });
  });

  it("galat jaringan menjadi gagal", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("offline"))));
    expect(await kirimCheckin(input)).toMatchObject({ status: "gagal", muatUlang: false });
  });
});

describe("util check-in", () => {
  it("rapikanCatatan", () => {
    expect(rapikanCatatan(undefined)).toBeUndefined();
    expect(rapikanCatatan("  ")).toBeUndefined();
    expect(rapikanCatatan(" a ")).toBe("a");
  });

  it("skala punya lima label", () => {
    expect(LABEL_SKALA).toHaveLength(5);
  });
});
