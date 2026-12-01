export type HistoryEntry = {
  id: string;
  title: string;
  date: string;
  people: number;
  total: number;
  share: number;
  tax: number;
};

const currency = new Intl.NumberFormat("id-ID");
export const rupiah = (value: number) => `Rp${currency.format(value)}`;
export const historyKey = (userId: string) => `kobi:split-bill:${userId}`;

let idCounter = 0;
/** Id unik; `crypto.randomUUID` hanya ada di konteks aman (HTTPS/localhost), jadi ada cadangan. */
export function newId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    // Jatuh ke id cadangan di bawah.
  }
  idCounter += 1;
  return `id-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.id === "string" && entry.id !== ""
    && typeof entry.title === "string" && typeof entry.date === "string"
    && isCount(entry.people) && isCount(entry.total) && isCount(entry.share) && isCount(entry.tax);
}

/** Ambil hanya entri riwayat yang valid dan tidak kembar dari data localStorage yang belum tentu utuh. */
export function parseHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const entries: HistoryEntry[] = [];
  for (const item of raw) {
    if (!isHistoryEntry(item) || seen.has(item.id)) continue;
    seen.add(item.id);
    entries.push({
      id: item.id, title: item.title, date: item.date,
      people: item.people, total: item.total, share: item.share, tax: item.tax,
    });
  }
  return entries;
}

export function saveLocalHistory(storage: Pick<Storage, "getItem" | "setItem">, userId: string, entry: HistoryEntry) {
  const key = historyKey(userId);
  const raw: unknown = JSON.parse(storage.getItem(key) ?? "[]");
  if (!Array.isArray(raw)) throw new Error("Riwayat lokal rusak.");
  const entries = parseHistory(raw);
  if (!entries.some(({ id }) => id === entry.id)) {
    storage.setItem(key, JSON.stringify([entry, ...entries]));
  }
}

export const exampleHistory: HistoryEntry[] = [
  { id: "demo-1", title: "Makan siang · Kantin FISIP", date: "17 Sept 2026 · 13.00", people: 4, total: 88000, share: 24200, tax: 2200 },
  { id: "demo-2", title: "Nugas bareng · Kopi Sudut", date: "16 Sept 2026 · 19.30", people: 3, total: 71500, share: 27500, tax: 2500 },
  { id: "demo-3", title: "Makan malam · Ayam Bakar", date: "15 Sept 2026 · 18.15", people: 5, total: 132000, share: 30800, tax: 2800 },
  { id: "demo-4", title: "Sarapan · Warung Bu Sari", date: "14 Sept 2026 · 08.00", people: 3, total: 54000, share: 19000, tax: 0 },
];
