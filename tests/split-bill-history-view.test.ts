import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BillDetailView, HistoryList } from "@/components/split-bill/history-view";

describe("tampilan history Split Bill", () => {
  it("menampilkan kondisi kosong tanpa tagihan contoh", () => {
    const html = renderToStaticMarkup(createElement(HistoryList, { bills: [] }));
    expect(html).toContain("Belum ada riwayat");
    expect(html).toContain("Buat tagihan");
    expect(html).not.toContain("Kantin FISIP");
    expect(html).not.toContain("Data contoh");
  });
  it("menampilkan ringkasan lama tanpa tautan rincian yang tidak tersedia", () => {
    const html = renderToStaticMarkup(createElement(HistoryList, { bills: [
      { id: "lama", title: "Makan siang", date: "2 Des 2026", people: 2, total: 22000, share: 11000, tax: 1000 },
    ] }));
    expect(html).toContain("Makan siang");
    expect(html).toContain("Rp11.000");
    expect(html).not.toContain("/riwayat/split-bill/");
  });
  it("menampilkan semua item dan peserta meskipun namanya sama", () => {
    const bill = {
      id: "b1", title: "Makan sore", createdAt: "2026-12-02T05:00:00Z",
      participantCount: 2, subtotal: 30000, tax: 3000, total: 33000,
      selfSubtotal: 10000, selfTax: 1000, selfTotal: 11000, ratePercent: 10, selfParticipantId: "you",
      items: [
        { id: "a", name: "Nasi ayam", quantity: 1, unitPrice: 10000, subtotal: 10000, owner: "you" },
        { id: "b", name: "Nasi ikan", quantity: 1, unitPrice: 20000, subtotal: 20000, owner: "other" },
      ],
      participants: [
        { id: "you", name: "Rina", subtotal: 10000, tax: 1000, total: 11000 },
        { id: "other", name: "Rina", subtotal: 20000, tax: 2000, total: 22000 },
      ],
    };
    const html = renderToStaticMarkup(createElement(BillDetailView, { bill }));
    for (const text of ["Nasi ayam", "Nasi ikan", "Rincian item", "Seluruh peserta", "Rp11.000", "Rp22.000", "Rp33.000", "(kamu)"])
      expect(html).toContain(text);
    expect(html.match(/<li/g)).toHaveLength(4);
  });
});
