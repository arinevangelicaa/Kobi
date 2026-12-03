import type { Metadata } from "next";

import CatatForm from "@/components/nutrition/catat-form";
import { BATAS_TEKS_INPUT } from "@/lib/validation/meal";

export const metadata: Metadata = { title: "Catat | Kobi" };

export default async function CatatPage({ searchParams }: {
  searchParams: Promise<{ menu?: string | string[] }>;
}) {
  const { menu } = await searchParams;
  const teksAwal = typeof menu === "string" ? menu.trim().slice(0, BATAS_TEKS_INPUT) : "";

  return (
    <>
      <header className="px-3 pt-[11px] pb-5">
        <h1 className="text-2xl leading-9 font-semibold text-orange">Catat</h1>
        <p className="mt-2 text-sm leading-5">
          Catat makanmu hari ini untuk mengetahui nutrisi di dalamnya
        </p>
      </header>
      <CatatForm key={teksAwal} teksAwal={teksAwal} />
    </>
  );
}
