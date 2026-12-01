import type { Kesenjangan, ZatGizi } from "@/lib/services/nutrition-gap";

/** Zat yang jadi sorotan utama (docs/prd.md: kesenjangan protein dan zat besi, bukan kalori). */
const ZAT_UTAMA: readonly ZatGizi[] = ["protein_g", "zat_besi_mg"];

export interface KesenjanganTerpisah {
  /** Protein dan zat besi yang masih kurang, yang paling kurang dulu. */
  utama: Kesenjangan[];
  /** Zat utama yang sudah tercukupi. */
  tercukupi: Kesenjangan[];
  /** Karbohidrat dan lemak yang masih kurang: tampil sebagai informasi tambahan. */
  lainnya: Kesenjangan[];
}

/** Memisahkan kesenjangan harian menjadi sorotan utama dan informasi tambahan. */
export function pisahkanKesenjangan(kesenjangan: readonly Kesenjangan[]): KesenjanganTerpisah {
  const urut = [...kesenjangan].sort((a, b) => a.rasio - b.rasio);
  const adalahUtama = (gap: Kesenjangan) => ZAT_UTAMA.includes(gap.zat);
  return {
    utama: urut.filter((gap) => adalahUtama(gap) && gap.kurang > 0),
    tercukupi: urut.filter((gap) => adalahUtama(gap) && gap.kurang <= 0),
    lainnya: urut.filter((gap) => !adalahUtama(gap) && gap.kurang > 0),
  };
}
