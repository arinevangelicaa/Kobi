const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Jarak dibulatkan supaya tidak terkesan presisi: ke 10 m di bawah 1 km, ke 0,1 km di atasnya. */
export function formatJarak(meter: number): string {
  if (meter < 1000) return `± ${Math.max(10, Math.round(meter / 10) * 10)} m`;
  return `± ${angka.format(Math.round(meter / 100) / 10)} km`;
}
import type { Lokasi } from "@/components/recommendation/lokasi";
import type { TransportasiRekomendasi } from "@/lib/validation/recommendation";


export function tautanRuteWarung(nama: string, lokasi: Lokasi | undefined, transportasi: TransportasiRekomendasi): string {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", lokasi ? `${lokasi.latitude},${lokasi.longitude}` : `${nama}, Yogyakarta`);
  url.searchParams.set("travelmode", transportasi === "jalan_kaki" ? "walking" : "driving");
  return url.href;
}
