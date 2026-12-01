import { describe, expect, it } from "vitest";

import { pisahkanKesenjangan } from "@/components/nutrition/kesenjangan";
import { hitungKesenjangan } from "@/lib/services/nutrition-gap";

const target = { protein_g: 60, karbohidrat_g: 300, lemak_g: 70, zat_besi_mg: 18, kalori: 2000 };

describe("pisahkanKesenjangan", () => {
  it("menaruh protein dan zat besi di sorotan utama, kalori tidak pernah ikut", () => {
    const gap = hitungKesenjangan(target, { protein_g: 10, karbohidrat_g: 20, lemak_g: 5, zat_besi_mg: 9, kalori: 400 });
    const hasil = pisahkanKesenjangan(gap);
    expect(hasil.utama.map((g) => g.zat).sort()).toEqual(["protein_g", "zat_besi_mg"]);
    expect(hasil.lainnya.map((g) => g.zat).sort()).toEqual(["karbohidrat_g", "lemak_g"]);
    expect(hasil.tercukupi).toEqual([]);
  });

  it("mengurutkan yang paling kurang dulu dan memisahkan yang tercukupi", () => {
    const gap = hitungKesenjangan(target, { protein_g: 70, karbohidrat_g: 400, lemak_g: 80, zat_besi_mg: 3, kalori: 2500 });
    const hasil = pisahkanKesenjangan(gap);
    expect(hasil.utama.map((g) => g.zat)).toEqual(["zat_besi_mg"]);
    expect(hasil.tercukupi.map((g) => g.zat)).toEqual(["protein_g"]);
    expect(hasil.lainnya).toEqual([]);
  });

  it("kosong bila tidak ada kesenjangan (target belum ada)", () => {
    expect(pisahkanKesenjangan([])).toEqual({ utama: [], tercukupi: [], lainnya: [] });
  });
});
