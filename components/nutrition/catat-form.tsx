"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import Button from "@/components/ui/button";
import Disclaimer from "@/components/ui/disclaimer";
import CatatPhotoPicker from "@/components/nutrition/catat-photo-picker";
import { pisahkanKesenjangan } from "@/components/nutrition/kesenjangan";
import { GalatMealClient, simpanCatatanMakan, ulangiEstimasiMakan, type HasilAnalisis } from "@/lib/meal-client";
import { kalimatKesenjangan } from "@/lib/services/nutrition-gap";
import { BATAS_TEKS_INPUT, mealCreateSchema } from "@/lib/validation/meal";

const formatGizi = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const nutrisiUtama = [
  { key: "protein_g", label: "Protein", unit: "g" },
  { key: "zat_besi_mg", label: "Zat besi", unit: "mg" },
] as const;
const nutrisiLain = [
  { key: "karbohidrat_g", label: "Karbohidrat", unit: "g" },
  { key: "lemak_g", label: "Lemak", unit: "g" },
  { key: "kalori_estimasi", label: "Kalori", unit: "kkal" },
] as const;

const PESAN_TERTUNDA = "Estimasi masih tertunda. Coba lagi nanti.";

export default function CatatForm({ teksAwal = "" }: { teksAwal?: string }) {
  const router = useRouter();
  const [teks, setTeks] = useState(teksAwal);
  const [hasil, setHasil] = useState<HasilAnalisis | null>(null);
  const [galat, setGalat] = useState("");
  const [sesiHabis, setSesiHabis] = useState(false);
  const [info, setInfo] = useState("");
  const [proses, setProses] = useState<"simpan" | "ulangi" | null>(null);
  const sedangProses = useRef(false);
  const meal = hasil?.meal;
  const estimasi = meal?.estimasi;
  const sudahDicatat = meal?.teks_input === teks.trim();
  const kesenjangan = pisahkanKesenjangan(hasil?.gizi_harian?.kesenjangan ?? []);
  const adaTarget = Boolean(hasil?.gizi_harian?.target);

  async function analisis(jenis: "simpan" | "ulangi", request: () => Promise<HasilAnalisis>) {
    if (sedangProses.current) return;
    sedangProses.current = true;
    setProses(jenis);
    setGalat("");
    setSesiHabis(false);
    setInfo("");
    try {
      const baru = await request();
      // Respons reproses tidak membawa gizi_harian; pertahankan yang sudah ada.
      setHasil((sebelumnya) => ({ ...baru, gizi_harian: baru.gizi_harian ?? sebelumnya?.gizi_harian }));
      if (jenis === "ulangi" && !baru.meal.estimasi) setInfo(PESAN_TERTUNDA);
      if (jenis === "ulangi" && baru.meal.estimasi) router.refresh();
    } catch (error) {
      if (error instanceof GalatMealClient) {
        if (error.kode === "UNAUTHORIZED") setSesiHabis(true);
        if (error.kode === "ESTIMATE_IN_PROGRESS") router.refresh();
      }
      setGalat(error instanceof Error ? error.message : "Catatan tidak dapat diproses.");
    } finally {
      sedangProses.current = false;
      setProses(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sedangProses.current) return;
    if (sudahDicatat) {
      setTeks("");
      setHasil(null);
      setGalat("");
      setSesiHabis(false);
      setInfo("");
      return;
    }

    const parsed = mealCreateSchema.safeParse({ teks_input: teks });
    if (!parsed.success) {
      setGalat(parsed.error.issues[0].message);
      return;
    }
    void analisis("simpan", () => simpanCatatanMakan(parsed.data.teks_input));
  }

  return (
    <div className="space-y-4">
      <form method="post" onSubmit={submit} className="grid gap-3.5 rounded-3xl bg-white p-4 ring-1 ring-green/10 ring-inset">
        <div className="grid gap-2">
          <label htmlFor="deskripsi-makanan" className="text-sm leading-5">Apa yang kamu makan?</label>
          <textarea
            id="deskripsi-makanan"
            name="teks_input"
            value={teks}
            onChange={(event) => {
              setTeks(event.target.value);
              setGalat("");
              setSesiHabis(false);
            }}
            placeholder="Nasi ayam panggang 1 porsi, nasi putih 1 porsi, dan tumis sayur 1 porsi."
            className="min-h-24 w-full resize-y rounded-xl border border-green bg-cream px-[15px] py-[11px] text-sm leading-5 placeholder:text-green/75 focus-visible:outline-2 focus-visible:outline-offset-2"
            maxLength={BATAS_TEKS_INPUT}
            readOnly={proses !== null}
            required
          />
        </div>
        <CatatPhotoPicker key={meal?.id ?? "draft"} />
        <Button
          type="submit"
          disabled={proses !== null}
          className="cursor-pointer rounded-xl! text-sm font-semibold text-white! focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-65"
        >
          {proses === "simpan" ? "Menganalisis…" : sudahDicatat ? "Catat lagi" : "Analisis"}
        </Button>
        {galat && (
          <p role="alert" className="text-sm">
            {galat}
            {sesiHabis && (
              <>
                {" "}
                <Link href="/login?callbackUrl=%2Fcatat" className="font-semibold underline underline-offset-2">Masuk lagi</Link>
              </>
            )}
          </p>
        )}
      </form>

      <section aria-labelledby="judul-analisis" aria-live="polite" aria-busy={proses !== null} className="grid gap-2 rounded-3xl bg-green-light px-4 py-3 ring-1 ring-green/10 ring-inset">
        <h2 id="judul-analisis" className="text-sm font-semibold">Hasil Analisis</h2>
        <div className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-green/10 ring-inset">
          {estimasi && meal ? (
            <>
              <h3 className="break-words font-semibold">{hasil?.items.map((item) => item.nama).join(", ") || meal.teks_input}</h3>

              <div className="grid gap-1">
                <p className="text-xs font-semibold">Gizi dari makanan ini</p>
                <dl className="grid grid-cols-2 gap-2 text-[13px]">
                  {nutrisiUtama.map(({ key, label, unit }) => (
                    <div key={key} className="rounded-xl bg-green-light px-2 py-1.5">
                      <dt className="text-xs">{label}</dt>
                      <dd className="font-semibold">{formatGizi.format(estimasi[key])} {unit}</dd>
                    </div>
                  ))}
                </dl>
                <details>
                  <summary className="cursor-pointer text-xs font-semibold">Detail lainnya</summary>
                  <dl className="mt-1 grid gap-1 text-[13px]">
                    {nutrisiLain.map(({ key, label, unit }) => (
                      <div key={key} className="flex justify-between gap-2">
                        <dt>{label}</dt>
                        <dd className="shrink-0 font-semibold">{formatGizi.format(estimasi[key])} {unit}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </div>

              <div className="grid gap-1" aria-labelledby="judul-kesenjangan-catat" role="group">
                <p id="judul-kesenjangan-catat" className="text-xs font-semibold">Kesenjangan gizi hari ini</p>
                {hasil?.gizi_harian ? (
                  adaTarget ? (
                    <>
                      <ul className="list-disc space-y-1 pl-5 text-sm marker:text-orange">
                        {kesenjangan.utama.map((gap) => <li key={gap.zat}>{kalimatKesenjangan(gap)}</li>)}
                        {kesenjangan.tercukupi.map((gap) => <li key={gap.zat}>{kalimatKesenjangan(gap)}</li>)}
                      </ul>
                      {kesenjangan.lainnya.length > 0 && (
                        <details>
                          <summary className="cursor-pointer text-xs font-semibold">Zat gizi lain</summary>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                            {kesenjangan.lainnya.map((gap) => <li key={gap.zat}>{kalimatKesenjangan(gap)}</li>)}
                          </ul>
                        </details>
                      )}
                    </>
                  ) : (
                    <p className="text-sm">
                      Target gizi belum tersedia.{" "}
                      <Link href="/profil" className="font-semibold underline underline-offset-2">Lengkapi profil</Link>{" "}
                      untuk melihat kesenjangan harianmu.
                    </p>
                  )
                ) : (
                  <p className="text-sm">
                    Ringkasan kesenjangan hari ini ada di{" "}
                    <Link href="/beranda" className="font-semibold underline underline-offset-2">Beranda</Link>.
                  </p>
                )}
              </div>

              <p className="text-xs leading-4 text-green/75">
                Angka ini merupakan estimasi berdasarkan porsi yang dicatat.
                {meal.rendah_keyakinan && " Tingkat keyakinan estimasi rendah."}
              </p>
              <Disclaimer />
            </>
          ) : meal ? (
            <>
              <p className="text-sm">Makanan sudah dicatat. Estimasi gizi belum tersedia.</p>
              {info && <p role="status" className="text-sm font-semibold">{info}</p>}
              <button
                type="button"
                disabled={proses !== null}
                onClick={() => void analisis("ulangi", () => ulangiEstimasiMakan(meal.id))}
                className="min-h-8 cursor-pointer justify-self-start text-sm font-semibold underline underline-offset-2 disabled:opacity-65"
              >
                {proses === "ulangi" ? "Menganalisis…" : "Coba estimasi lagi"}
              </button>
              <Disclaimer />
            </>
          ) : (
            <p className="text-sm">{proses === "simpan" ? "Sedang menghitung estimasi gizi…" : "Hasil estimasi gizi akan tampil di sini."}</p>
          )}
        </div>
      </section>
    </div>
  );
}
