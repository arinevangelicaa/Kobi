"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";

import { GalatMealClient, ulangiEstimasiMakan } from "@/lib/meal-client";

export default function HistoryEstimateRetry({ id }: { id: string }) {
  const router = useRouter();
  const [pesan, action, pending] = useActionState(async () => {
    try {
      const { meal } = await ulangiEstimasiMakan(id);
      if (!meal.estimasi) return "Estimasi masih tertunda. Coba lagi nanti.";
      router.refresh();
      return "Estimasi berhasil diperbarui.";
    } catch (galat) {
      if (galat instanceof GalatMealClient && galat.kode === "ESTIMATE_IN_PROGRESS") router.refresh();
      return galat instanceof Error ? galat.message : "Estimasi gagal diperbarui.";
    }
  }, "");

  return (
    <form action={action}>
      <button type="submit" disabled={pending || pesan === "Estimasi berhasil diperbarui."} className="min-h-8 cursor-pointer rounded px-1 text-xs font-semibold underline underline-offset-2 focus-visible:outline-2 disabled:cursor-default disabled:opacity-60">
        {pending ? "Menghitung estimasi…" : "Coba estimasi lagi"}
      </button>
      {pesan && <p role="status" className="text-xs">{pesan}</p>}
    </form>
  );
}
