"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { GalatMealClient, hapusCatatanMakan } from "@/lib/meal-client";

const tombol = "min-h-8 cursor-pointer rounded px-1 text-xs font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-60";

/** Hapus satu catatan makan dengan konfirmasi dua langkah, lalu muat ulang riwayat. */
export default function HistoryMealDelete({ id }: { id: string }) {
  const router = useRouter();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [menghapus, setMenghapus] = useState(false);
  const [galat, setGalat] = useState("");
  const [sesiHabis, setSesiHabis] = useState(false);

  async function hapus() {
    setMenghapus(true);
    setGalat("");
    try {
      await hapusCatatanMakan(id);
    } catch (e) {
      // 404: catatan sudah tidak ada (mis. dihapus dari tab lain); tampilan cukup disegarkan.
      if (!(e instanceof GalatMealClient && e.status === 404)) {
        setGalat(e instanceof Error ? e.message : "Catatan tidak dapat dihapus.");
        setSesiHabis(e instanceof GalatMealClient && e.kode === "UNAUTHORIZED");
        setMenghapus(false);
        return;
      }
    }
    router.refresh();
    // Kartu biasanya hilang setelah muat ulang; bila masih ada, tombol kembali normal.
    setMenghapus(false);
    setKonfirmasi(false);
  }

  if (!konfirmasi) {
    return (
      <button type="button" onClick={() => setKonfirmasi(true)} className={tombol}>
        Hapus catatan
      </button>
    );
  }

  return (
    <div role="group" aria-label="Konfirmasi hapus catatan" className="grid gap-0.5">
      <p className="text-xs/[17px]">Hapus catatan ini? Tidak bisa dibatalkan.</p>
      <div className="flex gap-3">
        <button type="button" onClick={hapus} disabled={menghapus || sesiHabis} className={tombol}>
          {menghapus ? "Menghapus…" : "Ya, hapus"}
        </button>
        <button type="button" onClick={() => { setKonfirmasi(false); setGalat(""); setSesiHabis(false); }} disabled={menghapus} className={tombol}>
          Batal
        </button>
      </div>
      {galat && (
        <p role="alert" className="text-xs/[17px]">
          {galat}
          {sesiHabis && (
            <>
              {" "}
              <Link href="/login?callbackUrl=%2Friwayat" className="font-semibold underline underline-offset-2">Masuk lagi</Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
