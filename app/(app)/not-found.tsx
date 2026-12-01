import Link from "next/link";

export const metadata = { title: "Halaman tidak ditemukan | Kobi" };

export default function AppNotFound() {
  return (
    <div className="mt-8 space-y-3 rounded-[20px] bg-green-light p-4 text-sm">
      <h1 className="text-xl font-semibold text-orange">Halaman tidak ditemukan</h1>
      <p>Halaman yang kamu cari tidak ada atau sudah dipindahkan.</p>
      <Link href="/beranda" className="inline-block rounded font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2">
        Kembali ke Beranda
      </Link>
    </div>
  );
}
