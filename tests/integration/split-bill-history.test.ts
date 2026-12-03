import { describe, expect, it } from "vitest";
import { GET as daftar, POST as simpan } from "@/app/api/split-bills/route";
import { GET as detail } from "@/app/api/split-bills/[id]/route";
import { buatUser, get, masukSebagai, pakaiDbBersih, paramsId } from "./helpers";

pakaiDbBersih();

const tagihan = {
  title: "Makan bersama",
  selfParticipantId: "arin",
  ratePercent: 10,
  participants: [{ id: "arin", name: "Arin" }, { id: "teman", name: "Teman" }],
  items: [{ id: "nasi", name: "Nasi", quantity: 1, unitPrice: 10001, owner: "all" }],
};

function kiriman(body: unknown = tagihan) {
  return new Request("http://localhost/api/split-bills", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": "intent-uji" },
    body: JSON.stringify(body),
  });
}

describe("Riwayat Split Bill", () => {
  it("menyimpan satu tagihan meski dua permintaan tiba bersamaan dan menolak perubahan dengan key yang sama", async () => {
    const pemilik = await buatUser();
    masukSebagai(pemilik.id);

    const respons = await Promise.all([simpan(kiriman()), simpan(kiriman())]);
    expect(respons.map((item) => item.status).sort()).toEqual([200, 201]);
    const [pertama, kedua] = await Promise.all(respons.map((item) => item.json()));
    expect(pertama.bill).toEqual(kedua.bill);
    expect(pertama.bill).toMatchObject({ total: 11001, participantCount: 2, selfTotal: 5501 });
    expect((await simpan(kiriman({ ...tagihan, title: "Tagihan berbeda" }))).status).toBe(409);

    const list = await daftar(get("/api/split-bills?page=1"));
    expect(list.headers.get("cache-control")).toContain("no-store");
    expect((await list.json()).bills).toHaveLength(1);
  });

  it("menampilkan snapshot kepada sesi pemilik berikutnya dan menyembunyikannya dari akun lain", async () => {
    const pemilik = await buatUser();
    const akunLain = await buatUser();
    masukSebagai(pemilik.id);
    const { bill } = await (await simpan(kiriman())).json();

    masukSebagai(null);
    expect((await daftar(get("/api/split-bills"))).status).toBe(401);
    masukSebagai(pemilik.id);
    const hasil = await detail(get("/api/split-bills/" + bill.id), paramsId(bill.id));
    expect(await hasil.json()).toEqual({ success: true, bill });
    expect(bill.items[0]).toMatchObject({ name: "Nasi", subtotal: 10001 });
    expect(bill.participants.map((orang: { name: string }) => orang.name)).toEqual(["Arin", "Teman"]);

    masukSebagai(akunLain.id);
    expect((await (await daftar(get("/api/split-bills"))).json()).bills).toEqual([]);
    expect((await detail(get("/api/split-bills/" + bill.id), paramsId(bill.id))).status).toBe(404);
    expect((await detail(get("/api/split-bills/buruk"), paramsId("buruk"))).status).toBe(404);
  });

  it("menolak pemilik item yang tidak ada", async () => {
    masukSebagai((await buatUser()).id);
    const body = { ...tagihan, items: [{ ...tagihan.items[0], owner: "tidak-ada" }] };
    expect((await simpan(kiriman(body))).status).toBe(400);
  });

  it("menolak NUL di teks sebelum menyimpan snapshot JSONB", async () => {
    masukSebagai((await buatUser()).id);
    expect((await simpan(kiriman({ ...tagihan, title: "Makan\u0000bersama" }))).status).toBe(400);
  });
});
