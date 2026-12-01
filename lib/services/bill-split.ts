/**
 * Pembagian tagihan (split bill). Murni, tanpa efek samping, semua dalam rupiah bulat.
 *
 * Aturan:
 * - Item berpemilik satu peserta dibebankan penuh ke peserta itu.
 * - Item "all" (atau pemilik yang tidak dikenal) dibagi rata; sisa rupiah
 *   dibagikan satu per satu ke peserta berurutan dari yang pertama.
 * - Pajak dihitung dari subtotal lalu dialokasikan proporsional dengan
 *   pembulatan kumulatif, sehingga jumlah pajak semua peserta persis sama
 *   dengan pajak total (tanpa selisih pembulatan).
 */

export type BillItem = {
  /** Jumlah; string kosong (kolom belum diisi) dianggap 0. */
  quantity: number | "";
  /** Harga satuan; string kosong (kolom belum diisi) dianggap 0. */
  price: number | "";
  /** id peserta, atau "all" untuk dibagi rata. */
  owner: string;
};

export type BillPerson = { id: string };

export type BillShare<P extends BillPerson> = P & {
  /** Pesanan peserta sebelum pajak. */
  amount: number;
  tax: number;
  total: number;
};

export type BillSplit<P extends BillPerson> = {
  subtotal: number;
  tax: number;
  total: number;
  shares: BillShare<P>[];
};

/** Bilangan bulat tak negatif; nilai tidak valid (NaN, Infinity, negatif) menjadi 0. */
function wholeRupiah(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

export function itemValue(item: Pick<BillItem, "quantity" | "price">): number {
  return wholeRupiah(Number(item.price)) * wholeRupiah(Number(item.quantity));
}

export function computeSubtotal(items: Pick<BillItem, "quantity" | "price">[]): number {
  return items.reduce((sum, item) => sum + itemValue(item), 0);
}

export function computeTax(subtotal: number, ratePercent: number): number {
  const rate = Number.isFinite(ratePercent) && ratePercent > 0 ? ratePercent : 0;
  return Math.round(subtotal * rate / 100);
}

/**
 * Alokasi `tax` ke peserta menurut porsi `amount`. Jumlah `amount` harus sama
 * dengan `subtotal`; hasil pajak selalu berjumlah persis `tax`.
 */
export function allocateTax<T extends { amount: number }>(portions: T[], subtotal: number, tax: number) {
  let allocated = 0;
  let allocatedTax = 0;
  return portions.map((person) => {
    allocated += person.amount;
    const cumulative = !subtotal ? 0 : allocated >= subtotal ? tax : Math.round(allocated * tax / subtotal);
    const personTax = cumulative - allocatedTax;
    allocatedTax = cumulative;
    return { ...person, tax: personTax, total: person.amount + personTax };
  });
}

export function splitBill<P extends BillPerson>(input: {
  items: BillItem[];
  people: P[];
  ratePercent: number;
}): BillSplit<P> {
  const { items, people, ratePercent } = input;
  const subtotal = computeSubtotal(items);
  const tax = computeTax(subtotal, ratePercent);
  if (!people.length) return { subtotal, tax, total: subtotal + tax, shares: [] };

  const known = new Set(people.map((person) => person.id));
  const portions = people.map((person, index) => {
    const amount = items.reduce((sum, item) => {
      const value = itemValue(item);
      if (item.owner === person.id) return sum + value;
      if (item.owner !== "all" && known.has(item.owner)) return sum;
      return sum + Math.floor(value / people.length) + Number(index < value % people.length);
    }, 0);
    return { ...person, amount };
  });

  return { subtotal, tax, total: subtotal + tax, shares: allocateTax(portions, subtotal, tax) };
}
