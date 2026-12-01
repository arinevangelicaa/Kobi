import { describe, expect, it, vi } from "vitest";
import { historyKey, saveLocalHistory } from "@/components/split-bill/history-data";

const entry = { id: "intent", title: "Makan", date: "2 Des 2026", people: 2, total: 22000, share: 11000, tax: 1000 };

describe("riwayat Split Bill di browser", () => {
  it("mempertahankan riwayat lama dan menyimpan satu entri per percobaan", () => {
    const previous = { ...entry, id: "lama" };
    const storage = new Map([[historyKey("arin"), JSON.stringify([previous])], [historyKey("lain"), "[]"]]);
    const adapter = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) };
    saveLocalHistory(adapter, "arin", entry);
    saveLocalHistory(adapter, "arin", entry);
    expect(JSON.parse(storage.get(historyKey("arin"))!)).toEqual([entry, previous]);
    expect(storage.get(historyKey("lain"))).toBe("[]");
  });

  it("mempertahankan data mentah ketika riwayat rusak", () => {
    const setItem = vi.fn();
    expect(() => saveLocalHistory({ getItem: () => "{", setItem }, "arin", entry)).toThrow();
    expect(setItem).not.toHaveBeenCalled();
  });
});
