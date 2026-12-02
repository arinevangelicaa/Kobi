/** Acuan lemak per porsi memperkirakan minyak, cara olah, dan bahan pada menu sejenis. */
export function giziPorsiUmum(energiKkal: number, proteinG: number, lemakG: number) {
  // Faktor Atwater umum untuk hidangan tanpa alkohol. Karbohidrat didekati dari sisa energi.
  const sisaEnergi = energiKkal - (proteinG * 4 + lemakG * 9);
  if (![energiKkal, proteinG, lemakG, sisaEnergi].every((nilai) => Number.isFinite(nilai) && nilai >= 0)) {
    throw new RangeError("Perkiraan gizi menu tidak sesuai dengan total energi.");
  }

  return {
    estimasi_kalori: energiKkal,
    estimasi_protein_g: proteinG,
    estimasi_lemak_g: lemakG,
    estimasi_karbohidrat_g: Math.round(sisaEnergi / 4),
    sumber_gizi: "Perkiraan umum",
  };
}
