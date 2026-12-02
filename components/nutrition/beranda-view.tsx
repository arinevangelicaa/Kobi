import Image from "next/image";
import Link from "next/link";
import { Search } from "lucide-react";

import BerandaCard from "@/components/nutrition/beranda-card";
import BerandaCheckin from "@/components/nutrition/beranda-checkin";
import IkonMakan from "@/components/nutrition/ikon-makan";
import DailyNutritionCard from "@/components/nutrition/daily-nutrition-card";
import Disclaimer from "@/components/ui/disclaimer";
import type { DataBeranda } from "@/lib/services/beranda";

const formatTanggal = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "full",
  timeZone: "Asia/Jakarta",
});

const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const zatUtama = [
  { zat: "protein_g", label: "Protein", satuan: "g" },
  { zat: "zat_besi_mg", label: "Zat besi", satuan: "mg" },
] as const;
const namaHari = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export default function BerandaView({ data, nama }: {
  data: DataBeranda;
  nama?: string;
}) {
  const { gizi, progres, jadwal, checkin, rekomendasi } = data;
  const { target } = gizi;
  const adaEstimasi = gizi.jumlah_catatan > gizi.jumlah_tanpa_estimasi;
  const kaloriMaks = Math.max(1, target?.kalori ?? 0, ...progres.map((hari) => hari.kalori ?? 0));

  return (
    <div className="space-y-3">
      <header className="flex items-center gap-3">
        <Image
          src="/assets/beranda/027e7.svg"
          alt=""
          width={71}
          height={67}
          className="-ml-0.5 w-[70.75px] shrink-0"
        />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold wrap-break-word">
            {nama ? `Hai, ${nama}` : "Hai!"}
          </h1>
          <time dateTime={gizi.tanggal} className="text-sm text-green/75">
            {formatTanggal.format(new Date(`${gizi.tanggal}T00:00:00Z`))}
          </time>
        </div>
      </header>
      <BerandaCard judul="Progres Nutrisi" hijau>
        {target && adaEstimasi ? (
          <ul aria-label="Pemenuhan protein dan zat besi hari ini" className="space-y-2">
            {zatUtama.map(({ zat, label, satuan }) => {
              const persen = target[zat] > 0 ? Math.round(Math.min(1, gizi.asupan[zat] / target[zat]) * 100) : 100;
              return (
                <li key={zat} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs font-semibold">
                    <span>{label}</span>
                    <span>{angka.format(gizi.asupan[zat])} / {angka.format(target[zat])} {satuan} ({persen}%)</span>
                  </div>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-bone">
                    <div className="h-full rounded-full bg-orange" style={{ width: `${persen}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs">
            {!target
              ? "Lengkapi profil agar kebutuhan protein dan zat besimu bisa dihitung."
              : "Catat makanan hari ini untuk melihat progres protein dan zat besimu."}
          </p>
        )}
        <details>
          <summary className="cursor-pointer text-xs font-semibold">Lihat asupan energi 7 hari</summary>
          <ul aria-label="Asupan energi per hari dalam kkal" className="mt-2 flex h-[97px] items-end gap-2">
            {progres.map(({ tanggal, kalori }) => {
              const [, bulan, hari] = tanggal.split("-");
              const label = `${Number(hari)}/${Number(bulan)}`;
              const nilai = kalori === null ? "belum ada estimasi" : `${angka.format(kalori)} kkal`;
              return (
                <li key={tanggal} title={`${label} · ${nilai}`} className="flex w-[26px] min-w-0 shrink flex-col items-center gap-1.5">
                  <span className="sr-only">{label}, {nilai}</span>
                  <span aria-hidden="true" className="w-full rounded-sm bg-orange" style={{ height: Math.max(1, (kalori ?? 0) / kaloriMaks * 76) }} />
                  {kalori !== null && <span aria-hidden="true" className="text-xxs text-green/70">{label}</span>}
                </li>
              );
            })}
          </ul>
        </details>
      </BerandaCard>

      <BerandaCheckin key={checkin.id ?? "tanpa-catatan"} data={checkin} />

      <BerandaCard judul="Jadwal berikutnya" hijau>
        {jadwal ? (
          <div className="grid min-h-[28px] grid-cols-3 items-start gap-x-2 gap-y-1 text-xs">
            <p className="wrap-break-word font-semibold">{jadwal.nama}</p>
            <p>{jadwal.mulai.replace(":", ".")}–{jadwal.selesai.replace(":", ".")}</p>
            {jadwal.ruang && <p className="wrap-break-word font-semibold">{jadwal.ruang}</p>}
            {jadwal.berlangsung && <p className="col-span-full font-semibold">Sedang berlangsung</p>}
            {jadwal.selisih > 0 && <p className="col-span-full">{namaHari[jadwal.hari - 1]}{jadwal.selisih === 7 ? " depan" : ""}</p>}
          </div>
        ) : <p className="text-xs">Belum ada jadwal kuliah.</p>}
      </BerandaCard>

      <BerandaCard judul="Rekomendasi terakhir" hijau>
        {rekomendasi ? (
          <div className="flex items-start gap-2.5">
            <IkonMakan />
            <div className="min-w-0 text-xs leading-[19px]">
              <h3 className="text-sm font-semibold">{rekomendasi.nama}</h3>
              <p>{rekomendasi.warung}{rekomendasi.jarak !== null && ` (${angka.format(rekomendasi.jarak)} m)`}</p>
              <p>{[
                rupiah.format(rekomendasi.harga),
                rekomendasi.protein !== null && `${angka.format(rekomendasi.protein)} g protein`,
              ].filter(Boolean).join(" | ")}</p>
              <p>Cocok untuk sela {rekomendasi.sela} menit</p>
            </div>
          </div>
        ) : <p className="text-xs">Belum ada rekomendasi.</p>}
        <Link
          href="/rekomendasi"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cream px-4 text-sm font-semibold text-green hover:bg-yellow focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Search aria-hidden="true" size={18} />
          Cari rekomendasi
        </Link>
      </BerandaCard>

      <DailyNutritionCard gizi={gizi} />
      <Disclaimer />
    </div>
  );
}
