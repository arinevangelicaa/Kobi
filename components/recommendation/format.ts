const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Jarak dibulatkan supaya tidak terkesan presisi: ke 10 m di bawah 1 km, ke 0,1 km di atasnya. */
export function formatJarak(meter: number): string {
  if (meter < 1000) return `± ${Math.max(10, Math.round(meter / 10) * 10)} m`;
  return `± ${angka.format(Math.round(meter / 100) / 10)} km`;
}
