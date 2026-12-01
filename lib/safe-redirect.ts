/**
 * Pengaman open redirect untuk `callbackUrl` (docs/architecture.md bagian 12).
 *
 * Hanya path relatif satu-origin yang diterima: diawali satu "/", tanpa skema,
 * tanpa host, tanpa "\" (browser menganggapnya "/"), dan tanpa karakter
 * kontrol (browser membuang tab/newline, jadi "/\t/evil.com" menjadi
 * "//evil.com"). Selain itu kembali ke `fallback`.
 */
export const REDIRECT_BAWAAN = "/beranda";

const ORIGIN_UJI = "http://kobi.invalid";

export function pathRedirectAman(
  nilai: string | string[] | null | undefined,
  fallback: string = REDIRECT_BAWAAN,
): string {
  if (typeof nilai !== "string") return fallback;
  if (!nilai.startsWith("/") || nilai.startsWith("//")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(nilai)) return fallback;

  try {
    // Sabuk pengaman kedua: hasil resolusi harus tetap di origin yang sama.
    if (new URL(nilai, ORIGIN_UJI).origin !== ORIGIN_UJI) return fallback;
  } catch {
    return fallback;
  }
  return nilai;
}
