"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import BerandaCard from "@/components/nutrition/beranda-card";
import { GalatTrenClient, muatTrenMingguan, type TrenMingguan } from "@/lib/trend-client";

type Keadaan =
  | { tahap: "memuat" }
  | { tahap: "siap"; tren: TrenMingguan }
  | { tahap: "sesi_habis"; pesan: string }
  | { tahap: "dibatasi"; pesan: string }
  | { tahap: "galat"; pesan: string };

/** Minimal check-in per minggu agar pola ditampilkan (sama dengan MIN_CHECKIN_MINGGUAN di server). */
const MIN_CHECKIN = 3;

const formatAngka = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const formatHari = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", timeZone: "UTC" });

const kelasTombol =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-green px-4 text-sm font-semibold text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green focus-visible:ring-offset-2 focus-visible:ring-offset-bone";
const kelasTautan =
  "inline-flex min-h-11 items-center rounded-md text-sm font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green focus-visible:ring-offset-2 focus-visible:ring-offset-bone";

function skala(nilai: number | null): string {
  return nilai === null ? "—" : `${formatAngka.format(nilai)} dari 5`;
}

function labelMinggu(mulai: string, selesai: string): string {
  try {
    return `${formatHari.format(new Date(`${mulai}T00:00:00Z`))} – ${formatHari.format(new Date(`${selesai}T00:00:00Z`))}`;
  } catch {
    return `${mulai} – ${selesai}`;
  }
}

function Kerangka() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Memuat pola mingguan</span>
      <div aria-hidden="true" className="space-y-2 motion-reduce:animate-none animate-pulse">
        <div className="h-4 w-full rounded bg-green-light" />
        <div className="h-4 w-4/5 rounded bg-green-light" />
        <div className="grid grid-cols-2 gap-2">
          <div className="h-12 rounded-xl bg-green-light" />
          <div className="h-12 rounded-xl bg-green-light" />
        </div>
      </div>
    </div>
  );
}

function PolaProtein({ tren }: { tren: TrenMingguan }) {
  const dapatDibandingkan = tren.per_rentang_protein.filter(
    (r) => r.cukup_data && r.rata_energi !== null && r.rata_fokus !== null,
  );

  return (
    <div className="space-y-1">
      <h3 className="text-sm font-semibold">Energi dan fokus menurut protein per makan</h3>
      {dapatDibandingkan.length > 0 ? (
        <>
          <ul className="space-y-1">
            {dapatDibandingkan.map((r) => (
              <li key={r.kunci} className="rounded-xl bg-green-light px-3 py-2 text-xs">
                <p className="font-semibold">Protein {r.label}</p>
                <p>
                  Energi {skala(r.rata_energi)} · Fokus {skala(r.rata_fokus)} · {r.jumlah_checkin} check-in
                </p>
              </li>
            ))}
          </ul>
          <p className="text-xs">Angka ini hanya menunjukkan pola yang tercatat, bukan sebab dan akibat.</p>
        </>
      ) : (
        <p className="text-xs">
          Belum ada rentang protein dengan check-in yang cukup untuk dibandingkan. Setiap rentang butuh minimal 2 check-in.
        </p>
      )}
    </div>
  );
}

function IsiTren({ tren }: { tren: TrenMingguan }) {
  if (tren.status === "data_kurang") {
    const sisa = Math.max(0, MIN_CHECKIN - tren.jumlah_checkin);
    return (
      <div className="space-y-2">
        <p className="text-sm">
          Minggu ini baru ada {tren.jumlah_checkin} check-in. Pola energi dan fokus baru bisa ditampilkan setelah minimal{" "}
          {MIN_CHECKIN} check-in dalam satu minggu
          {sisa > 0 ? `, jadi masih kurang ${sisa}` : ""}.
        </p>
        <p className="text-sm">Isi check-in energi dan fokus setelah makan agar polanya mulai terlihat.</p>
        <Link href="/catat" className={kelasTautan}>
          Catat makanan
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed">{tren.narasi.teks}</p>
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-green-light px-3 py-2 text-xs">
          <dt className="font-semibold">Rata-rata energi</dt>
          <dd>{skala(tren.rata_energi)}</dd>
        </div>
        <div className="rounded-xl bg-green-light px-3 py-2 text-xs">
          <dt className="font-semibold">Rata-rata fokus</dt>
          <dd>{skala(tren.rata_fokus)}</dd>
        </div>
      </dl>
      <PolaProtein tren={tren} />
    </div>
  );
}

export default function TrendCard() {
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: "memuat" });
  const [percobaan, setPercobaan] = useState(0);

  useEffect(() => {
    const pembatal = new AbortController();
    muatTrenMingguan(undefined, pembatal.signal).then(
      (tren) => {
        if (!pembatal.signal.aborted) setKeadaan({ tahap: "siap", tren });
      },
      (galat: unknown) => {
        if (pembatal.signal.aborted) return;
        if (galat instanceof GalatTrenClient) {
          if (galat.kode === "UNAUTHORIZED") setKeadaan({ tahap: "sesi_habis", pesan: galat.message });
          else if (galat.kode === "RATE_LIMITED") setKeadaan({ tahap: "dibatasi", pesan: galat.message });
          else setKeadaan({ tahap: "galat", pesan: galat.message });
        } else {
          setKeadaan({ tahap: "galat", pesan: "Pola mingguan tidak dapat dimuat. Coba lagi." });
        }
      },
    );
    return () => pembatal.abort();
  }, [percobaan]);

  function muatUlang() {
    setKeadaan({ tahap: "memuat" });
    setPercobaan((n) => n + 1);
  }

  return (
    <BerandaCard judul="Pola mingguan">
      {keadaan.tahap === "memuat" && <Kerangka />}

      {keadaan.tahap === "siap" && (
        <>
          <p className="text-xs text-green/75">
            {labelMinggu(keadaan.tren.minggu.mulai, keadaan.tren.minggu.selesai)}
            {keadaan.tren.status === "ok" && ` · ${keadaan.tren.jumlah_checkin} check-in`}
          </p>
          <IsiTren tren={keadaan.tren} />
          <p className="rounded-xl bg-cream px-3 py-2 text-xs leading-relaxed">{keadaan.tren.disclaimer}</p>
        </>
      )}

      {keadaan.tahap === "sesi_habis" && (
        <div className="space-y-2">
          <p role="alert" className="text-sm">{keadaan.pesan}</p>
          <Link href="/login?callbackUrl=%2Fberanda" className={kelasTautan}>
            Masuk kembali
          </Link>
        </div>
      )}

      {(keadaan.tahap === "dibatasi" || keadaan.tahap === "galat") && (
        <div className="space-y-2">
          <p role="alert" className="text-sm">{keadaan.pesan}</p>
          <button type="button" onClick={muatUlang} className={kelasTombol}>
            Coba lagi
          </button>
        </div>
      )}
    </BerandaCard>
  );
}
