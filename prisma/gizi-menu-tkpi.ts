// Nilai per 100 g bagian yang dapat dimakan. Kode dan halaman ada di docs/data-warung.md.
const TKPI = {
  AP001: { energi: 180, protein: 3, lemak: 0.3, karbohidrat: 39.8 },
  AP085: { energi: 102, protein: 6.2, lemak: 3.9, karbohidrat: 10.5 },
  CP062: { energi: 115, protein: 9.7, lemak: 8.5, karbohidrat: 2.5 },
  FP026: { energi: 286, protein: 32.1, lemak: 16.1, karbohidrat: 1.1 },
  FP032: { energi: 244, protein: 36.7, lemak: 9.2, karbohidrat: 1 },
  FP041: { energi: 168, protein: 13, lemak: 9.6, karbohidrat: 7.5 },
  HP001: { energi: 251, protein: 16.3, lemak: 19.4, karbohidrat: 1.4 },
  JR006: { energi: 61, protein: 3.2, lemak: 3.5, karbohidrat: 4.3 },
} as const;

export function giziPorsiTkpi(bahan: Partial<Record<keyof typeof TKPI, number>>) {
  const total = { energi: 0, protein: 0, lemak: 0, karbohidrat: 0 };
  for (const kode of Object.keys(bahan) as (keyof typeof TKPI)[]) {
    const gram = bahan[kode] ?? 0;
    const nilai = TKPI[kode];
    // Akumulasi makro dalam persepuluhan agar pembulatan akhir konsisten.
    total.energi += nilai.energi * gram;
    total.protein += Math.round(nilai.protein * 10) * gram;
    total.lemak += Math.round(nilai.lemak * 10) * gram;
    total.karbohidrat += Math.round(nilai.karbohidrat * 10) * gram;
  }
  return {
    estimasi_kalori: Math.round(total.energi / 100),
    estimasi_protein_g: Math.round(total.protein / 100) / 10,
    estimasi_lemak_g: Math.round(total.lemak / 100) / 10,
    estimasi_karbohidrat_g: Math.round(total.karbohidrat / 100) / 10,
    sumber_gizi: "TKPI 2020",
  };
}
