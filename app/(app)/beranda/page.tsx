import { redirect } from "next/navigation";

import BerandaView from "@/components/nutrition/beranda-view";
import TrendCard from "@/components/nutrition/trend-card";
import { auth } from "@/lib/auth";
import { dapatkanBeranda } from "@/lib/services/beranda";

export const metadata = { title: "Beranda | Kobi" };

export default async function BerandaPage() {
  const sesi = await auth();
  if (!sesi?.user?.id) redirect("/login?callbackUrl=%2Fberanda");

  // Galat basis data tidak boleh sampai ke halaman galat bawaan framework.
  const data = await dapatkanBeranda(sesi.user.id).catch((galat: unknown) => {
    console.error("Beranda gagal dimuat", galat);
    return null;
  });

  if (!data) {
    return (
      <div className="mt-8 space-y-3 rounded-[20px] bg-green-light p-4 text-sm">
        <h1 className="text-xl font-semibold text-orange">Beranda belum bisa dimuat</h1>
        <p role="alert">Data kamu aman. Coba muat ulang halaman ini sebentar lagi.</p>
        <a href="/beranda" className="inline-block rounded font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2">
          Coba lagi
        </a>
      </div>
    );
  }

  const nama = sesi.user.name?.trim().split(/\s+/)[0];

  return (
    <div className="space-y-3">
      <BerandaView data={data} nama={nama} />
      <TrendCard />
    </div>
  );
}
