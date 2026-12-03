"use client";

import Link from "next/link";
import { ArrowLeft, MapPin, Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import Button from "@/components/ui/button";
import { formatJarak, tautanRuteWarung } from "@/components/recommendation/format";
import { ambilLokasi, GalatLokasi, LOKASI_PUSAT_KAMPUS } from "@/components/recommendation/lokasi";
import {
  GalatRekomendasiClient,
  mintaRekomendasi,
  pilihRekomendasi,
  type HasilRekomendasi,
  type ItemRekomendasi,
} from "@/lib/recommendation-client";
import { recommendationQuerySchema, type TransportasiRekomendasi } from "@/lib/validation/recommendation";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const angkaGizi = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

const ANGGARAN_AWAL = "20000";
const PILIHAN_ANGGARAN = [10000, 15000, 20000, 30000];
const PILIHAN_SELA: ReadonlyArray<{ menit: number | null; label: string }> = [
  { menit: 30, label: "30 menit" },
  { menit: 45, label: "45 menit" },
  { menit: 60, label: "1 jam" },
  { menit: 90, label: "1,5 jam" },
  { menit: 120, label: "2 jam" },
  { menit: null, label: "Sesuai jadwal" },
];
const SELA_AWAL = 45;
const LABEL_FILTER = "w-fit rounded-lg bg-green-light px-2.5 py-1 text-sm font-semibold leading-5 text-green";
const PILIHAN_TRANSPORTASI = [
  { value: "kendaraan", label: "Naik kendaraan" },
  { value: "jalan_kaki", label: "Jalan kaki" },
] as const;

type SumberLokasi = "gps" | "kampus";

function Pilihan({
  name,
  value,
  checked,
  onChange,
  disabled,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  disabled: boolean;
  children: string;
}) {
  return (
    <label className="relative">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="peer sr-only"
      />
      <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-green bg-cream px-3 text-sm font-semibold peer-checked:bg-green peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:cursor-default peer-disabled:opacity-65">
        {children}
      </span>
    </label>
  );
}

function KartuRekomendasi({ item, urutan, transportasi }: {
  item: ItemRekomendasi;
  urutan: number;
  transportasi: TransportasiRekomendasi;
}) {
  const [pilihan, setPilihan] = useState<"awal" | "menyimpan" | "dipilih" | GalatRekomendasiClient>("awal");
  const dialogLokasi = useRef<HTMLDialogElement>(null);
  const tombolLokasi = useRef<HTMLButtonElement>(null);
  const judulDialog = useId();
  const menyimpan = pilihan === "menyimpan";
  const dipilih = pilihan === "dipilih";
  const gizi = [
    { label: "Karbohidrat", nilai: item.estimasi_karbohidrat_g, satuan: "g" },
    { label: "Protein", nilai: item.estimasi_protein_g, satuan: "g" },
    { label: "Lemak", nilai: item.estimasi_lemak_g, satuan: "g" },
    { label: "Energi", nilai: item.estimasi_kalori, satuan: "kkal" },
  ];

  async function simpanPilihan() {
    if (!item.rekomendasi_id || menyimpan || dipilih) return;
    setPilihan("menyimpan");
    try {
      await pilihRekomendasi(item.rekomendasi_id);
      setPilihan("dipilih");
      dialogLokasi.current?.showModal();
    } catch (galat) {
      setPilihan(galat instanceof GalatRekomendasiClient
        ? galat
        : new GalatRekomendasiClient("Pilihan belum bisa disimpan. Coba lagi.", "UNKNOWN"));
    }
  }

  return (
    <li className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-green/10 ring-inset">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1">
        <h3 className="font-semibold wrap-break-word">
          <span className="sr-only">Pilihan {urutan}: </span>
          {item.nama_menu}
        </h3>
        <p className="text-right text-sm font-semibold whitespace-nowrap text-orange">{rupiah.format(item.estimasi_harga)}</p>
        <button
          ref={tombolLokasi}
          type="button"
          aria-haspopup="dialog"
          onClick={() => dialogLokasi.current?.showModal()}
          className="col-span-2 inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 justify-self-start rounded-lg bg-green-light/55 px-2 py-1.5 text-left text-xs leading-5 font-semibold text-green hover:bg-green-light focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <MapPin aria-hidden="true" size={15} className="shrink-0" />
          <span className="min-w-0 wrap-break-word underline underline-offset-2">{item.nama_warung}</span>
        </button>
      </div>
      <dl className="grid gap-1 text-[13px]">
        <div className="flex justify-between gap-2">
          <dt>Jarak</dt>
          <dd className="text-right font-semibold">{formatJarak(item.jarak_meter)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Durasi</dt>
          <dd className="text-right font-semibold">± {Math.round(item.total_waktu_dibutuhkan_menit)} menit</dd>
        </div>
      </dl>
      {gizi.some(({ nilai }) => nilai != null) && (
        <div className="rounded-xl border border-green/15 p-2.5 text-[13px]">
          <p className="font-semibold">Estimasi Gizi</p>
          <dl className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1">
            {gizi.map(({ label, nilai, satuan }) => (
              <div className="flex flex-wrap items-baseline justify-between gap-x-1" key={label}>
                <dt>{label}</dt>
                <dd className="font-semibold">
                  {nilai == null ? <><span aria-hidden="true">—</span><span className="sr-only">Belum tersedia</span></>
                    : `${angkaGizi.format(nilai)} ${satuan}`}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {item.alasan !== "Sesuai anggaran dan sela waktumu." && (
        <p className="rounded-xl bg-green-light px-2 py-1.5 text-[13px]">{item.alasan}</p>
      )}
      {item.rekomendasi_id && (
        <>
          <Button
            type="button"
            variant="outline"
            disabled={menyimpan || dipilih}
            onClick={() => void simpanPilihan()}
            className="min-h-11 rounded-xl! border-green/30! text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-75"
          >
            {dipilih ? "Dipilih" : menyimpan ? "Menyimpan pilihan…" : "Pilih menu ini"}
          </Button>
          <div role="status" className="text-xs">{dipilih && "Pilihanmu tersimpan."}</div>
          {dipilih && (
            <Link
              href={{ pathname: "/catat", query: { menu: item.nama_menu } }}
              className="flex min-h-11 items-center justify-center rounded-xl bg-green px-3 text-sm font-semibold text-cream focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Catat setelah makan
            </Link>
          )}
          {pilihan instanceof GalatRekomendasiClient && (
            <p role="alert" className="text-sm">
              {pilihan.message}
              {pilihan.kode === "UNAUTHORIZED" && (
                <> <Link href="/login?callbackUrl=%2Frekomendasi" className="font-semibold underline">Masuk lagi</Link></>
              )}
            </p>
          )}
        </>
      )}
      <dialog
        ref={dialogLokasi}
        aria-labelledby={judulDialog}
        onClose={() => tombolLokasi.current?.focus()}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl border border-green/20 bg-bone p-5 text-green shadow-xl backdrop:bg-black/45"
      >
        <h4 id={judulDialog} className="text-base font-semibold">Buka lokasi warung?</h4>
        <p className="mt-1 text-sm wrap-break-word">{item.nama_warung}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => dialogLokasi.current?.close()}
            className="min-h-11 cursor-pointer rounded-xl border border-green/40 px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Nanti saja
          </button>
          <a
            href={tautanRuteWarung(item.nama_warung, item.lokasi_warung, transportasi)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => dialogLokasi.current?.close()}
            className="flex min-h-11 items-center rounded-xl bg-green px-3 text-sm font-semibold text-cream focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Buka Google Maps
          </a>
        </div>
      </dialog>
    </li>
  );
}

type InfoSela = Pick<HasilRekomendasi, "sela_waktu_menit" | "sumber_sela" | "kelas_berikutnya">;

export default function RecommendationScreen({ punyaJadwal = null }: { punyaJadwal?: boolean | null }) {
  const [anggaran, setAnggaran] = useState(ANGGARAN_AWAL);
  const [sela, setSela] = useState<number | null>(SELA_AWAL);
  const [sumber, setSumber] = useState<SumberLokasi>("gps");
  const [transportasi, setTransportasi] = useState<TransportasiRekomendasi>("jalan_kaki");
  const [proses, setProses] = useState<"lokasi" | "cari" | null>(null);
  const [galat, setGalat] = useState("");
  const [galatKode, setGalatKode] = useState<string | null>(null);
  const [galatLokasi, setGalatLokasi] = useState(false);
  const [sesiHabis, setSesiHabis] = useState(false);
  const [hasil, setHasil] = useState<ItemRekomendasi[] | null>(null);
  const [infoSela, setInfoSela] = useState<InfoSela | null>(null);
  const sedangProses = useRef(false);
  const judulHasil = useRef<HTMLHeadingElement>(null);

  // Pindahkan fokus ke judul hasil agar pembaca layar tahu hasilnya sudah muncul.
  useEffect(() => {
    if (hasil) judulHasil.current?.focus();
  }, [hasil]);

  const nilaiAnggaran = anggaran === "" ? Number.NaN : Number(anggaran);
  const sedangMemuat = proses !== null;
  const bisaPilihSelaManual = galatKode === "NO_SCHEDULE" || galatKode === "IN_CLASS" || galatKode === "GAP_TOO_SHORT";

  function gunakanPusatKampus() {
    setSumber("kampus");
    setGalat("");
    setGalatKode(null);
    setGalatLokasi(false);
    setHasil(null);
    setInfoSela(null);
  }

  async function cari(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sedangProses.current) return;

    setGalat("");
    setGalatKode(null);
    setGalatLokasi(false);
    setSesiHabis(false);

    // Periksa isian dulu supaya izin lokasi tidak diminta untuk isian yang pasti ditolak.
    const cekAnggaran = recommendationQuerySchema.shape.batas_anggaran.safeParse(nilaiAnggaran);
    if (!cekAnggaran.success) {
      setGalat(
        Number.isNaN(nilaiAnggaran)
          ? "Isi batas anggaran dengan angka."
          : (cekAnggaran.error.issues[0]?.message ?? "Batas anggaran tidak valid."),
      );
      return;
    }

    sedangProses.current = true;
    setHasil(null);
    setInfoSela(null);
    try {
      let lokasi = LOKASI_PUSAT_KAMPUS;
      if (sumber === "gps") {
        setProses("lokasi");
        lokasi = await ambilLokasi();
      }
      setProses("cari");
      const jawaban = await mintaRekomendasi({
        ...lokasi,
        batas_anggaran: cekAnggaran.data,
        transportasi,
        ...(sela !== null ? { sela_waktu_menit: sela } : {}),
      });
      setHasil(jawaban.rekomendasi);
      setInfoSela({
        sela_waktu_menit: jawaban.sela_waktu_menit,
        sumber_sela: jawaban.sumber_sela,
        kelas_berikutnya: jawaban.kelas_berikutnya,
      });
    } catch (error) {
      if (error instanceof GalatLokasi) setGalatLokasi(true);
      if (error instanceof GalatRekomendasiClient) {
        setGalatKode(error.kode);
        if (error.kode === "UNAUTHORIZED") setSesiHabis(true);
      }
      setGalat(error instanceof Error ? error.message : "Rekomendasi belum bisa dimuat. Coba lagi.");
    } finally {
      sedangProses.current = false;
      setProses(null);
    }
  }

  return (
    <div className="space-y-4">
      <header className="px-1 pt-[11px]">
        <div className="flex items-center gap-2">
          <Link href="/beranda" aria-label="Kembali ke Beranda"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-green-light focus-visible:outline-2 focus-visible:outline-offset-2">
            <ArrowLeft aria-hidden="true" size={22} />
          </Link>
          <h1 className="text-2xl leading-9 font-semibold text-orange">Rekomendasi</h1>
        </div>
        <p className="mt-2 text-sm leading-5">
          Mau makan apa di sekitar UGM?
        </p>
      </header>

      <form
        method="post"
        onSubmit={(event) => void cari(event)}
        noValidate
        className="grid gap-4 rounded-3xl bg-white p-4 ring-1 ring-green/10 ring-inset"
      >
        <div className="grid gap-2">
          <label htmlFor="batas-anggaran" className={LABEL_FILTER}>Batas anggaran (Rp)</label>
          <input
            id="batas-anggaran"
            name="batas_anggaran"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={7}
            value={anggaran}
            onChange={(event) => {
              setAnggaran(event.target.value.replace(/\D/g, ""));
              setGalat("");
            }}
            readOnly={sedangMemuat}
            className="min-h-11 w-full rounded-xl border border-green bg-cream px-[15px] py-[11px] text-base leading-6 focus-visible:outline-2 focus-visible:outline-offset-2"
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Pilihan cepat anggaran">
            {PILIHAN_ANGGARAN.map((nilai) => (
              <button
                key={nilai}
                type="button"
                aria-pressed={nilaiAnggaran === nilai}
                disabled={sedangMemuat}
                onClick={() => {
                  setAnggaran(String(nilai));
                  setGalat("");
                }}
                className="min-h-11 cursor-pointer rounded-xl border border-green px-2 text-xs font-semibold aria-pressed:bg-green aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-65"
              >
                {rupiah.format(nilai)}
              </button>
            ))}
          </div>
        </div>

        <fieldset className="grid min-w-0 gap-2">
          <legend className={`mb-2 ${LABEL_FILTER}`}>Sela waktu</legend>
          <div className="grid grid-cols-3 gap-2">
            {PILIHAN_SELA.map(({ menit, label }) => (
              <Pilihan
                key={menit ?? "jadwal"}
                name="sela_waktu_menit"
                value={menit === null ? "jadwal" : String(menit)}
                checked={sela === menit}
                onChange={() => {
                  setSela(menit);
                  setGalat("");
                  setGalatKode(null);
                }}
                disabled={sedangMemuat}
              >
                {label}
              </Pilihan>
            ))}
          </div>
          {sela === null && punyaJadwal === false && (
            <Link href="/profil" className="justify-self-start text-xs font-semibold underline underline-offset-2">
              Tambahkan jadwal di Profil
            </Link>
          )}
        </fieldset>

        <fieldset className="grid min-w-0 gap-2">
          <legend className={`mb-2 ${LABEL_FILTER}`}>Lokasi</legend>
          <div className="grid grid-cols-2 gap-2">
            <Pilihan
              name="sumber_lokasi"
              value="gps"
              checked={sumber === "gps"}
              onChange={() => {
                setSumber("gps");
                setGalat("");
                setGalatLokasi(false);
              }}
              disabled={sedangMemuat}
            >
              Lokasiku sekarang
            </Pilihan>
            <Pilihan
              name="sumber_lokasi"
              value="kampus"
              checked={sumber === "kampus"}
              onChange={() => {
                setSumber("kampus");
                setGalat("");
                setGalatLokasi(false);
              }}
              disabled={sedangMemuat}
            >
              Pusat kampus
            </Pilihan>
          </div>
        </fieldset>

        <fieldset className="grid min-w-0 gap-2">
          <legend className={`mb-2 ${LABEL_FILTER}`}>Transportasi ke lokasi tujuan</legend>
          <div className="grid grid-cols-2 gap-2">
            {PILIHAN_TRANSPORTASI.map(({ value, label }) => (
              <Pilihan
                key={value}
                name="transportasi"
                value={value}
                checked={transportasi === value}
                onChange={() => {
                  setTransportasi(value);
                  setHasil(null);
                  setInfoSela(null);
                }}
                disabled={sedangMemuat}
              >
                {label}
              </Pilihan>
            ))}
          </div>
        </fieldset>

        <Button
          type="submit"
          disabled={sedangMemuat}
          className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl! text-sm font-semibold text-white! focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-65"
        >
          <Search aria-hidden="true" size={18} />
          {proses === "lokasi" ? "Mencari lokasimu…" : proses === "cari" ? "Mencari menu…" : "Cari rekomendasi"}
        </Button>

        {galat && (
          <div role="alert" className="grid gap-2 text-sm">
            <p>
              {galat}
              {sesiHabis && (
                <>
                  {" "}
                  <Link href="/login?callbackUrl=%2Frekomendasi" className="font-semibold underline underline-offset-2">
                    Masuk lagi
                  </Link>
                </>
              )}
            </p>
            {galatLokasi && sumber === "gps" && (
              <button
                type="button"
                onClick={gunakanPusatKampus}
                className="min-h-11 cursor-pointer justify-self-start rounded px-1 text-sm font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Pakai pusat kampus saja
              </button>
            )}
            {bisaPilihSelaManual && (
              <div className="flex flex-wrap items-center gap-3">
                {galatKode === "NO_SCHEDULE" && (
                  <Link
                    href="/profil"
                    className="inline-flex min-h-11 items-center rounded px-1 text-sm font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    Atur jadwal di Profil
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSela(SELA_AWAL);
                    setGalat("");
                    setGalatKode(null);
                  }}
                  className="min-h-11 cursor-pointer rounded px-1 text-sm font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Pilih sela 45 menit
                </button>
              </div>
            )}
          </div>
        )}
      </form>

      <section
        aria-labelledby="judul-hasil-rekomendasi"
        aria-busy={sedangMemuat}
        className="grid gap-2 rounded-3xl bg-green-light px-4 py-3 ring-1 ring-green/10 ring-inset"
      >
        <h2
          id="judul-hasil-rekomendasi"
          ref={judulHasil}
          tabIndex={-1}
          className="text-sm font-semibold focus:outline-none"
        >
          Hasil rekomendasi
        </h2>
        <div role="status" className="grid gap-2">
          {sedangMemuat ? (
            <p className="text-sm">{proses === "lokasi" ? "Menunggu lokasimu…" : "Mencari menu yang cocok…"}</p>
          ) : hasil === null ? (
            <p className="text-sm">Menu yang cocok akan tampil di sini setelah kamu mencari.</p>
          ) : hasil.length === 0 ? (
            <div className="grid gap-1 rounded-2xl bg-white p-3 text-sm ring-1 ring-green/10 ring-inset">
              <p className="font-semibold">Belum ada menu yang cocok.</p>
              <p>Coba naikkan anggaran atau pilih sela waktu yang lebih panjang.</p>
            </div>
          ) : (
            <>
              {infoSela?.sumber_sela === "jadwal_kuliah" && infoSela.sela_waktu_menit && (
                <p className="text-xs text-green/75">
                  Sela waktu dari jadwal kuliah: ± {infoSela.sela_waktu_menit} menit
                  {infoSela.kelas_berikutnya
                    ? ` sebelum ${infoSela.kelas_berikutnya.mata_kuliah} (${infoSela.kelas_berikutnya.jam_mulai.replace(":", ".")})`
                    : ""}
                  .
                </p>
              )}
              {infoSela?.sumber_sela === "bebas_hari_ini" && (
                <p className="text-xs text-green/75">
                  Tidak ada jadwal kuliah lagi hari ini, sehingga sela waktu tidak dibatasi.
                </p>
              )}
            </>
          )}
        </div>
        {hasil?.length === 0 && sumber === "gps" && (
          <button
            type="button"
            onClick={gunakanPusatKampus}
            className="min-h-11 cursor-pointer justify-self-start rounded px-1 text-sm font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Pakai pusat kampus saja
          </button>
        )}
        {hasil !== null && hasil.length > 0 && (
          <>
            <ol className="grid gap-2">
              {hasil.map((item, indeks) => (
                <KartuRekomendasi
                  key={item.rekomendasi_id ?? item.menu_item_id}
                  item={item}
                  urutan={indeks + 1}
                  transportasi={transportasi}
                />
              ))}
            </ol>
            {hasil.some((item) => !item.rekomendasi_id) && (
              <p className="text-sm">Pilihan belum bisa disimpan untuk hasil ini. Coba cari lagi.</p>
            )}
          </>
        )}
      </section>

      <p className="px-1 text-xs text-green/80">Estimasi gizi bukan nasihat medis.</p>
    </div>
  );
}
