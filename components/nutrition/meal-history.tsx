import Link from "next/link";

import HistoryEstimateRetry from "@/components/nutrition/history-estimate-retry";
import { dapatkanRiwayatMakan, type EntriRiwayatMakan, type JenisRiwayatMakan } from "@/lib/services/meal-history";

const tanggal = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
const jam = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const nutrisi = [
  ["Kalori", "kalori_estimasi", "kkal"],
  ["Protein", "protein_g", "g"],
  ["Karbohidrat", "karbohidrat_g", "g"],
  ["Lemak", "lemak_g", "g"],
] as const;

const fokusLink = "rounded font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2";

function WaktuMakan({ waktu, analisis = false }: { waktu: string; analisis?: boolean }) {
  const waktuMakan = new Date(waktu);
  const pukul = jam.format(waktuMakan);
  return (
    <time dateTime={waktu} className="text-[11px]/4">
      {tanggal.format(waktuMakan)}{analisis ? ` · ${pukul.replace(".", ":")}` : ` ${pukul.replace(":", ".")}`}
    </time>
  );
}

function KartuMakan({ entri }: { entri: EntriRiwayatMakan }) {
  const estimasi = entri.estimasi;
  const ringkasan = [
    entri.total_harga === null ? null : `Rp${angka.format(entri.total_harga)}`,
    estimasi && `${angka.format(estimasi.kalori_estimasi)} kkal`,
    estimasi && `${angka.format(estimasi.protein_g)} g protein`,
  ].filter(Boolean).join(" | ");

  return (
    <li className="flex min-h-[124px] items-center gap-3 rounded-[20px] bg-green-light p-3">
      <span aria-hidden="true" className="size-[72px] shrink-0 rounded-xl bg-[#d9d9d9]" />
      <div className="grid min-w-0 gap-[3px] [overflow-wrap:anywhere]">
        <WaktuMakan waktu={entri.waktu_makan} />
        <h2 className="text-[15px]/[21px] font-semibold">{entri.teks_input}</h2>
        {entri.nama_warung && <p className="text-xs/[17px]">{entri.nama_warung}</p>}
        {ringkasan && <p className="text-xs/[17px]">{ringkasan}</p>}
        {!estimasi && <p className="text-xs/[17px]">Estimasi gizi tertunda</p>}
      </div>
    </li>
  );
}

function KartuAnalisis({ entri }: { entri: EntriRiwayatMakan }) {
  const estimasi = entri.estimasi;

  return (
    <li className="grid min-h-[132px] content-start gap-2 rounded-[20px] bg-green-light p-3">
      <div className="flex flex-wrap items-center justify-between gap-1 text-[#52725c]">
        <WaktuMakan waktu={entri.waktu_makan} analisis />
        <span className="rounded-full bg-bone px-2 py-0.5 text-xxs/4 text-green">Manual</span>
      </div>
      <h2 className="text-[15px]/[22px] font-semibold [overflow-wrap:anywhere]">{entri.teks_input}</h2>
      {estimasi ? (
        <>
          <dl className="grid min-h-12 grid-cols-2 gap-1.5 rounded-xl bg-bone px-2 py-[5px] min-[360px]:grid-cols-4">
            {nutrisi.map(([label, key, satuan]) => (
              <div key={key} className="min-w-0 [overflow-wrap:anywhere]">
                <dt className="text-xxs/[15px] text-[#52725c]">{label}</dt>
                <dd className="mt-px text-[13px]/5 font-semibold">{angka.format(estimasi[key])} {satuan}</dd>
              </div>
            ))}
          </dl>
          {entri.rendah_keyakinan && <p className="text-xs">Tingkat keyakinan estimasi rendah.</p>}
        </>
      ) : (
        <div className="rounded-xl bg-bone px-2 py-1.5">
          <p className="text-xs">Estimasi gizi tertunda.</p>
          <HistoryEstimateRetry id={entri.id} />
        </div>
      )}
    </li>
  );
}

export default async function MealHistory({ userId, jenis, halaman }: {
  userId: string;
  jenis: JenisRiwayatMakan;
  halaman: number;
}) {
  const tautan = (nomor: number) => `/riwayat?tab=${jenis}${nomor > 1 ? `&halaman=${nomor}` : ""}`;
  const hasil = await dapatkanRiwayatMakan(userId, halaman).catch((galat: unknown) => {
    console.error("Riwayat makan gagal dimuat", galat);
    return null;
  });

  if (!hasil) {
    return (
      <div className="space-y-2 rounded-[20px] bg-green-light p-4 text-sm">
        <p role="alert">Riwayat belum bisa dimuat.</p>
        <a href={tautan(halaman)} className={fokusLink}>Coba lagi</a>
      </div>
    );
  }

  if (!hasil.entri.length) {
    return (
      <div className="space-y-2 rounded-[20px] bg-green-light p-4 text-sm">
        <p>{halaman > 1 ? "Tidak ada catatan di halaman ini." : "Belum ada catatan makan."}</p>
        <Link href={halaman > 1 ? tautan(1) : "/catat"} className={fokusLink}>
          {halaman > 1 ? "Kembali ke halaman pertama" : "Catat makan"}
        </Link>
      </div>
    );
  }

  const Kartu = jenis === "makan" ? KartuMakan : KartuAnalisis;

  return (
    <>
      <ul className="space-y-2.5">
        {hasil.entri.map((entri) => <Kartu key={entri.id} entri={entri} />)}
      </ul>
      {(halaman > 1 || hasil.adaBerikutnya) && (
        <nav aria-label="Halaman riwayat" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          {halaman > 1 && <Link href={tautan(halaman - 1)} className={fokusLink}>Sebelumnya</Link>}
          {hasil.adaBerikutnya && <Link href={tautan(halaman + 1)} className={`ml-auto ${fokusLink}`}>Berikutnya</Link>}
        </nav>
      )}
    </>
  );
}
