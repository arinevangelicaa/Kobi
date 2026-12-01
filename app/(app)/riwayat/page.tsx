import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import MealHistory from "@/components/nutrition/meal-history";
import SplitBillHistory from "@/components/split-bill/history";
import { auth } from "@/lib/auth";
import { halamanRiwayat } from "@/lib/services/meal-history";

export const metadata = { title: "Riwayat | Kobi" };

const tabs = [
  { id: "makan", label: "Makan" },
  { id: "analisis", label: "Analisis" },
  { id: "split-bill", label: "Split Bill" },
] as const;

export default async function HistoryPage({ searchParams }: {
  searchParams: Promise<{ tab?: string | string[]; halaman?: string | string[] }>;
}) {
  const [{ tab, halaman }, session] = await Promise.all([searchParams, auth()]);
  const current = tabs.find(({ id }) => id === tab) ?? tabs[0];
  const nomor = halamanRiwayat(halaman);
  const userId = session?.user?.id;
  if (!userId) {
    const tujuan = `/riwayat?tab=${current.id}${nomor > 1 ? `&halaman=${nomor}` : ""}`;
    redirect(`/login?callbackUrl=${encodeURIComponent(tujuan)}`);
  }
  return <div className="space-y-4 pt-2">
    <h1 className={`text-[28px]/[42px] text-orange ${current.id === "split-bill" ? "font-bold" : "font-semibold"}`}>Riwayat {current.label}</h1>
    <nav aria-label="Jenis riwayat" className="grid grid-cols-3 gap-3">
      {tabs.map(({ id, label }) => <Link
        key={id} href={`/riwayat?tab=${id}`} aria-current={current.id === id ? "page" : undefined}
        className={`grid min-h-10 place-items-center rounded-full px-1 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${current.id === id ? "bg-green text-bone" : "bg-yellow hover:brightness-95"}`}>
        {label}
      </Link>)}
    </nav>
    {current.id === "split-bill"
      ? <SplitBillHistory userId={userId} />
      : <Suspense key={`${current.id}-${nomor}`} fallback={<p role="status" className="text-sm">Memuat riwayat…</p>}>
          <MealHistory userId={userId} jenis={current.id} halaman={nomor} />
        </Suspense>}
  </div>;
}
