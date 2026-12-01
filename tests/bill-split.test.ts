import { describe, expect, it } from "vitest";

import { newId, parseHistory } from "@/components/split-bill/history-data";
import { allocateTax, computeSubtotal, computeTax, splitBill, type BillItem } from "@/lib/services/bill-split";

const orang = (...ids: string[]) => ids.map((id) => ({ id, name: id }));
const jumlah = (angka: number[]) => angka.reduce((a, b) => a + b, 0);

describe("splitBill", () => {
  it("membebankan pesanan pribadi dan membagi item bersama hanya ke peserta terpilih", () => {
    const hasil = splitBill({
      people: orang("a", "b", "c"),
      ratePercent: 10,
      items: [
        { quantity: 1, price: 20000, owner: "a" },
        { quantity: 1, price: 30000, owner: "b" },
        { quantity: 1, price: 10000, owner: "c" },
        { quantity: 1, price: 12001, owner: ["b", "a"] },
      ],
    });
    expect(hasil.shares.map(({ amount }) => amount)).toEqual([26001, 36000, 10000]);
    expect(jumlah(hasil.shares.map(({ total }) => total))).toBe(79201);
    expect(hasil.total).toBe(79201);
  });

  it("contoh dari layar: tiga item dibagi rata untuk dua orang", () => {
    const items: BillItem[] = [
      { quantity: 2, price: 18000, owner: "all" },
      { quantity: 3, price: 4000, owner: "all" },
      { quantity: 1, price: 12000, owner: "all" },
    ];
    const hasil = splitBill({ items, people: orang("a", "b"), ratePercent: 10 });
    expect(hasil.subtotal).toBe(60000);
    expect(hasil.tax).toBe(6000);
    expect(hasil.total).toBe(66000);
    expect(hasil.shares.map((s) => s.total)).toEqual([33000, 33000]);
  });

  it("jumlah bagian semua peserta sama dengan total tanpa selisih pembulatan", () => {
    const items: BillItem[] = [
      { quantity: 1, price: 10001, owner: "all" },
      { quantity: 3, price: 3333, owner: "b" },
      { quantity: 7, price: 1999, owner: "all" },
    ];
    for (const rate of [0, 1, 7, 10, 11, 12.5, 100]) {
      for (const n of [1, 2, 3, 5, 7]) {
        const people = orang(...Array.from({ length: n }, (_, i) => (i === 1 ? "b" : `p${i}`)));
        const hasil = splitBill({ items, people, ratePercent: rate });
        expect(jumlah(hasil.shares.map((s) => s.amount))).toBe(hasil.subtotal);
        expect(jumlah(hasil.shares.map((s) => s.tax))).toBe(hasil.tax);
        expect(jumlah(hasil.shares.map((s) => s.total))).toBe(hasil.total);
        for (const s of hasil.shares) expect(Number.isInteger(s.total)).toBe(true);
      }
    }
  });

  it("sisa rupiah item bersama jatuh ke peserta berurutan dari yang pertama", () => {
    const hasil = splitBill({
      items: [{ quantity: 1, price: 10000, owner: "all" }],
      people: orang("a", "b", "c"),
      ratePercent: 0,
    });
    expect(hasil.shares.map((s) => s.amount)).toEqual([3334, 3333, 3333]);
    expect(hasil.shares.map((s) => s.tax)).toEqual([0, 0, 0]);
  });

  it("satu peserta menanggung seluruh tagihan", () => {
    const hasil = splitBill({
      items: [{ quantity: 2, price: 5000, owner: "all" }],
      people: orang("a"),
      ratePercent: 10,
    });
    expect(hasil.shares).toHaveLength(1);
    expect(hasil.shares[0]).toMatchObject({ amount: 10000, tax: 1000, total: 11000 });
  });

  it("penugasan tidak merata: item pribadi hanya untuk pemiliknya", () => {
    const hasil = splitBill({
      items: [
        { quantity: 1, price: 30000, owner: "a" },
        { quantity: 1, price: 10000, owner: "b" },
      ],
      people: orang("a", "b", "c"),
      ratePercent: 10,
    });
    expect(hasil.shares.map((s) => s.amount)).toEqual([30000, 10000, 0]);
    expect(hasil.shares.map((s) => s.tax)).toEqual([3000, 1000, 0]);
    expect(hasil.shares.map((s) => s.total)).toEqual([33000, 11000, 0]);
  });

  it("pajak tidak membuat selisih satu rupiah pada porsi yang sulit dibagi", () => {
    const hasil = splitBill({
      items: [
        { quantity: 1, price: 1, owner: "a" },
        { quantity: 1, price: 1, owner: "b" },
        { quantity: 1, price: 1, owner: "c" },
      ],
      people: orang("a", "b", "c"),
      ratePercent: 50,
    });
    expect(hasil.tax).toBe(2);
    expect(jumlah(hasil.shares.map((s) => s.tax))).toBe(2);
  });

  it("pemilik tidak dikenal dibagi rata sehingga tidak ada nilai yang hilang", () => {
    const hasil = splitBill({
      items: [{ quantity: 1, price: 9000, owner: "hantu" }],
      people: orang("a", "b", "c"),
      ratePercent: 10,
    });
    expect(hasil.shares.map((s) => s.amount)).toEqual([3000, 3000, 3000]);
    expect(jumlah(hasil.shares.map((s) => s.total))).toBe(hasil.total);
  });

  it("kasus kosong dan nol", () => {
    expect(splitBill({ items: [], people: orang("a", "b"), ratePercent: 10 })).toMatchObject({
      subtotal: 0, tax: 0, total: 0,
      shares: [{ amount: 0, tax: 0, total: 0 }, { amount: 0, tax: 0, total: 0 }],
    });
    expect(splitBill({ items: [{ quantity: 1, price: 5000, owner: "all" }], people: [], ratePercent: 10 }))
      .toEqual({ subtotal: 5000, tax: 500, total: 5500, shares: [] });
    const nol = splitBill({ items: [{ quantity: 1, price: 0, owner: "all" }], people: orang("a"), ratePercent: 10 });
    expect(nol.total).toBe(0);
  });

  it("kolom kosong atau tidak valid dihitung 0, bukan NaN", () => {
    const hasil = splitBill({
      items: [
        { quantity: 2, price: "", owner: "all" },
        { quantity: "", price: 7000, owner: "all" },
        { quantity: Number.NaN, price: 5000, owner: "all" },
        { quantity: 1, price: -100, owner: "all" },
        { quantity: 1, price: 2000, owner: "all" },
      ],
      people: orang("a", "b"),
      ratePercent: Number.NaN,
    });
    expect(hasil).toMatchObject({ subtotal: 2000, tax: 0, total: 2000 });
    expect(hasil.shares.map((s) => s.total)).toEqual([1000, 1000]);
  });

  it("mempertahankan properti tambahan peserta", () => {
    const hasil = splitBill({ items: [], people: [{ id: "a", name: "Kamu" }], ratePercent: 10 });
    expect(hasil.shares[0].name).toBe("Kamu");
  });
});

describe("computeSubtotal dan computeTax", () => {
  it("menjumlahkan harga kali jumlah", () => {
    expect(computeSubtotal([{ quantity: 2, price: 18000 }, { quantity: 3, price: 4000 }])).toBe(48000);
  });

  it("membulatkan pajak ke rupiah terdekat", () => {
    expect(computeTax(10005, 10)).toBe(1001);
    expect(computeTax(10004, 10)).toBe(1000);
    expect(computeTax(1000, -5)).toBe(0);
  });
});

describe("parseHistory dan newId", () => {
  const valid = { id: "a", title: "Makan", date: "1 Jan 2026", people: 2, total: 1000, share: 500, tax: 0 };

  it("menyaring entri rusak, kembar, dan non-array", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory({})).toEqual([]);
    const hasil = parseHistory([
      valid, valid,
      { ...valid, id: "b", total: "1000" },
      { ...valid, id: "c", share: Number.NaN },
      { ...valid, id: "d", people: -1 },
      { ...valid, id: "" },
      null, 5, "x",
      { ...valid, id: "e", ekstra: true },
    ]);
    expect(hasil.map((e) => e.id)).toEqual(["a", "e"]);
    expect(hasil[1]).not.toHaveProperty("ekstra");
  });

  it("newId selalu menghasilkan id berbeda", () => {
    const ids = new Set(Array.from({ length: 50 }, () => newId()));
    expect(ids.size).toBe(50);
  });
});

describe("allocateTax", () => {
  it("subtotal nol tidak membagi pajak", () => {
    expect(allocateTax([{ amount: 0 }, { amount: 0 }], 0, 0).map((p) => p.tax)).toEqual([0, 0]);
  });

  it("jumlah pajak peserta persis sama dengan pajak total pada nilai besar", () => {
    const portions = [{ amount: 333_333_333_333 }, { amount: 333_333_333_333 }, { amount: 333_333_333_334 }];
    const subtotal = 1_000_000_000_000;
    const tax = 123_456_789_012;
    const hasil = allocateTax(portions, subtotal, tax);
    expect(jumlah(hasil.map((p) => p.tax))).toBe(tax);
  });
});
