"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import BerandaCard from "@/components/nutrition/beranda-card";
import { BATAS_CATATAN_CHECKIN, kirimCheckin, LABEL_SKALA } from "@/lib/checkin-client";
import type { DataBeranda } from "@/lib/services/beranda";

const skala = [1, 2, 3, 4, 5] as const;
const skalaRingkas = [
  { nilai: 1, label: "Rendah" },
  { nilai: 3, label: "Sedang" },
  { nilai: 5, label: "Tinggi" },
] as const;

export default function BerandaCheckin({
  data,
}: {
  data: DataBeranda["checkin"];
}) {
  const router = useRouter();
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState("");
  const [sesiHabis, setSesiHabis] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [skalaLengkap, setSkalaLengkap] = useState(false);
  const sedangMenyimpan = useRef(false);
  const pilihanSkala = skalaLengkap
    ? skala.map((nilai) => ({ nilai, label: String(nilai) }))
    : skalaRingkas;

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sedangMenyimpan.current || selesai) return;
    if (!data.id) return;

    const nilai = new FormData(event.currentTarget);
    sedangMenyimpan.current = true;
    setMenyimpan(true);
    setPesan("");
    setSesiHabis(false);
    try {
      const hasil = await kirimCheckin({
        meal_log_id: data.id,
        tingkat_energi: Number(nilai.get("energi")),
        tingkat_fokus: Number(nilai.get("fokus")),
        catatan: String(nilai.get("catatan") ?? ""),
      });

      if (hasil.status === "sesi_habis") {
        setSesiHabis(true);
        setPesan(hasil.pesan);
        return;
      }
      if (hasil.status === "gagal") {
        setPesan(hasil.pesan);
        if (hasil.muatUlang) router.refresh();
        return;
      }
      setSelesai(true);
      setPesan("Check-in tersimpan.");
      router.refresh();
    } finally {
      sedangMenyimpan.current = false;
      setMenyimpan(false);
    }
  }

  return (
    <BerandaCard judul="Check-in">
      {!data.id ? (
        <p className="text-xs">{data.sudahLengkap ? "Check-in untuk semua catatan makan hari ini sudah lengkap." : "Catat makanan hari ini untuk mengisi check-in."}</p>
      ) : (
        <form onSubmit={simpan} className="space-y-2">
          <fieldset disabled={menyimpan || selesai} className="space-y-2">
            <legend className="sr-only">Kondisi setelah makan{data.jam ? ` pukul ${data.jam} WIB` : ""}</legend>
            {[{ nama: "energi", label: "Energi" }, { nama: "fokus", label: "Fokus" }].map(({ nama, label }) => (
              <div key={nama} role="group" aria-label={label} className={`grid items-center gap-2 ${skalaLengkap
                ? "grid-cols-[3.375rem_repeat(5,minmax(0,1fr))]"
                : "grid-cols-[3.375rem_repeat(3,minmax(0,1fr))]"}`}>
                <span className="text-sm font-semibold">{label}</span>
                {pilihanSkala.map(({ nilai, label: teks }) => (
                  <label key={nilai}>
                    <input type="radio" name={nama} value={nilai} required aria-label={`${label}: ${skalaLengkap ? `${nilai}, ${LABEL_SKALA[nilai - 1]}` : teks}`} className="peer sr-only" />
                    <span aria-hidden="true" className="grid min-h-9 cursor-pointer place-items-center rounded-lg bg-[#d9d9d9] text-xs font-medium text-green peer-checked:bg-green peer-checked:text-bone peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-green">
                      {teks}
                    </span>
                  </label>
                ))}
              </div>
            ))}
            <button type="submit" className="h-[38px] w-full rounded-xl bg-green text-sm font-semibold text-bone disabled:opacity-70">
              {menyimpan ? "Menyimpan…" : selesai ? "Tersimpan" : "Simpan"}
            </button>
            <details className="text-xs">
              <summary className="w-fit cursor-pointer rounded focus-visible:outline-2">Opsi tambahan</summary>
              <div className="mt-2 grid gap-1">
                {!skalaLengkap && (
                  <button type="button" className="min-h-8 justify-self-start font-semibold underline underline-offset-2" onClick={() => setSkalaLengkap(true)}>
                    Tampilkan skala lengkap
                  </button>
                )}
                <label htmlFor="checkin-catatan">Catatan (opsional)</label>
                <textarea
                  id="checkin-catatan"
                  name="catatan"
                  maxLength={BATAS_CATATAN_CHECKIN}
                  rows={2}
                  placeholder="Mis. ngantuk di kelas siang"
                  className="w-full resize-y rounded-lg border border-green/50 bg-bone px-2 py-1.5 placeholder:text-green/60 focus-visible:outline-2 focus-visible:outline-offset-2"
                />
              </div>
            </details>
          </fieldset>
          {pesan && (
            <p role="status" className="text-xs">
              {pesan}
              {sesiHabis && (
                <>
                  {" "}
                  <Link href="/login?callbackUrl=%2Fberanda" className="font-semibold underline underline-offset-2">Masuk lagi</Link>
                </>
              )}
            </p>
          )}
        </form>
      )}
    </BerandaCard>
  );
}
