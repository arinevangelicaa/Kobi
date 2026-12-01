"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import Button from "@/components/ui/button";
import Disclaimer from "@/components/ui/disclaimer";
import { formatJarak } from "@/components/recommendation/format";
import { ambilLokasi, GalatLokasi, LOKASI_PUSAT_KAMPUS } from "@/components/recommendation/lokasi";
import {
  GalatRekomendasiClient,
  mintaRekomendasi,
  pilihRekomendasi,
  type ItemRekomendasi,
} from "@/lib/recommendation-client";
import { recommendationQuerySchema } from "@/lib/validation/recommendation";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

const ANGGARAN_AWAL = "20000";
const PILIHAN_ANGGARAN = [10000, 15000, 20000, 30000];
const PILIHAN_SELA = [
  { menit: 30, label: "30 menit" },
  { menit: 45, label: "45 menit" },
  { menit: 60, label: "1 jam" },
  { menit: 90, label: "1,5 jam" },
  { menit: 120, label: "2 jam" },
];
const SELA_AWAL = 45;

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

function KartuRekomendasi({ item, urutan }: { item: ItemRekomendasi; urutan: number }) {
  const [pilihan, setPilihan] = useState<"awal" | "menyimpan" | "dipilih" | GalatRekomendasiClient>("awal");
  const menyimpan = pilihan === "menyimpan";
  const dipilih = pilihan === "dipilih";
  const garisLurus = item.sumber_jarak === "estimasi";

  async function simpanPilihan() {
    if (!item.rekomendasi_id || menyimpan || dipilih) return;
    setPilihan("menyimpan");
    try {
      await pilihRekomendasi(item.rekomendasi_id);
      setPilihan("dipilih");
    } catch (galat) {
      setPilihan(galat instanceof GalatRekomendasiClient
        ? galat
        : new GalatRekomendasiClient("Pilihan belum bisa disimpan. Coba lagi.", "UNKNOWN"));
    }
  }

  return (
    <li className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-green/10 ring-inset">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold wrap-break-word">
            <span className="sr-only">Pilihan {urutan}: </span>
            {item.nama_menu}
          </h3>
          <p className="text-sm wrap-break-word">{item.nama_warung}</p>
        </div>
        <p className="shrink-0 font-semibold text-orange">{rupiah.format(item.estimasi_harga)}</p>
      </div>
      <dl className="grid gap-1 text-[13px]">
        <div className="flex justify-between gap-2">
          <dt>Jarak</dt>
          <dd className="text-right font-semibold">
            {formatJarak(item.jarak_meter)}
            <span className="font-normal"> {garisLurus ? "garis lurus" : "lewat rute"}</span>
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Waktu yang terpakai</dt>
          <dd className="text-right font-semibold">± {Math.round(item.total_waktu_dibutuhkan_menit)} menit</dd>
        </div>
      </dl>
      <p className="rounded-xl bg-green-light px-2 py-1.5 text-[13px]">
        {item.estimasi_protein_g > 0
          ? `Cocok untuk menutup kebutuhan protein: ± ${angka.format(item.estimasi_protein_g)} g protein per porsi.`
          : "Pilihan yang masih muat di anggaran dan sela waktumu."}
      </p>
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
          <div role="status" className="sr-only">{dipilih && `Pilihan ${item.nama_menu} tersimpan.`}</div>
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
    </li>
  );
}

export default function RecommendationScreen() {
  const [anggaran, setAnggaran] = useState(ANGGARAN_AWAL);
  const [sela, setSela] = useState(SELA_AWAL);
  const [sumber, setSumber] = useState<SumberLokasi>("gps");
  const [proses, setProses] = useState<"lokasi" | "cari" | null>(null);
  const [galat, setGalat] = useState("");
  const [galatLokasi, setGalatLokasi] = useState(false);
  const [sesiHabis, setSesiHabis] = useState(false);
  const [hasil, setHasil] = useState<ItemRekomendasi[] | null>(null);
  const sedangProses = useRef(false);
  const judulHasil = useRef<HTMLHeadingElement>(null);

  // Pindahkan fokus ke judul hasil agar pembaca layar tahu hasilnya sudah muncul.
  useEffect(() => {
    if (hasil) judulHasil.current?.focus();
  }, [hasil]);

  const nilaiAnggaran = anggaran === "" ? Number.NaN : Number(anggaran);
  const sedangMemuat = proses !== null;
  const adaGarisLurus = hasil?.some((item) => item.sumber_jarak === "estimasi") ?? false;

  async function cari(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sedangProses.current) return;

    setGalat("");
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
    try {
      let lokasi = LOKASI_PUSAT_KAMPUS;
      if (sumber === "gps") {
        setProses("lokasi");
        lokasi = await ambilLokasi();
      }
      setProses("cari");
      const { rekomendasi } = await mintaRekomendasi({
        ...lokasi,
        batas_anggaran: cekAnggaran.data,
        sela_waktu_menit: sela,
      });
      setHasil(rekomendasi);
    } catch (error) {
      if (error instanceof GalatLokasi) setGalatLokasi(true);
      if (error instanceof GalatRekomendasiClient && error.kode === "UNAUTHORIZED") setSesiHabis(true);
      setGalat(error instanceof Error ? error.message : "Rekomendasi belum bisa dimuat. Coba lagi.");
    } finally {
      sedangProses.current = false;
      setProses(null);
    }
  }

  return (
    <div className="space-y-4">
      <header className="px-3 pt-[11px]">
        <h1 className="text-2xl leading-9 font-semibold text-orange">Rekomendasi</h1>
        <p className="mt-2 text-sm leading-5">
          Cari menu warung terdekat yang pas dengan anggaran dan sela waktumu, dengan protein yang membantu kebutuhan harianmu.
        </p>
      </header>

      <form
        method="post"
        onSubmit={(event) => void cari(event)}
        noValidate
        className="grid gap-4 rounded-3xl bg-white p-4 ring-1 ring-green/10 ring-inset"
      >
        <div className="grid gap-2">
          <label htmlFor="batas-anggaran" className="text-sm leading-5">Batas anggaran (Rp)</label>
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
            aria-describedby="petunjuk-anggaran"
            readOnly={sedangMemuat}
            className="min-h-11 w-full rounded-xl border border-green bg-cream px-[15px] py-[11px] text-base leading-6 focus-visible:outline-2 focus-visible:outline-offset-2"
          />
          <p id="petunjuk-anggaran" className="text-xs text-green/75">
            {Number.isNaN(nilaiAnggaran) ? "Minimal Rp1.000." : `${rupiah.format(nilaiAnggaran)}. Minimal Rp1.000.`}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan cepat anggaran">
            {PILIHAN_ANGGARAN.map((nilai) => (
              <button
                key={nilai}
                type="button"
                disabled={sedangMemuat}
                onClick={() => {
                  setAnggaran(String(nilai));
                  setGalat("");
                }}
                className="min-h-11 cursor-pointer rounded-xl border border-green px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-65"
              >
                {rupiah.format(nilai)}
              </button>
            ))}
          </div>
        </div>

        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 text-sm leading-5">Sela waktu</legend>
          <div className="grid grid-cols-3 gap-2">
            {PILIHAN_SELA.map(({ menit, label }) => (
              <Pilihan
                key={menit}
                name="sela_waktu_menit"
                value={String(menit)}
                checked={sela === menit}
                onChange={() => setSela(menit)}
                disabled={sedangMemuat}
              >
                {label}
              </Pilihan>
            ))}
          </div>
          <p className="text-xs text-green/75">Waktu pergi, makan, dan kembali harus muat di sela ini.</p>
        </fieldset>

        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 text-sm leading-5">Lokasi</legend>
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
          <p className="text-xs text-green/75">
            {sumber === "gps"
              ? "Peramban akan meminta izin lokasi saat kamu menekan Cari rekomendasi. Lokasi hanya dipakai untuk menghitung jarak."
              : "Jarak dihitung dari titik di sekitar pusat kampus UGM, bukan dari posisimu."}
          </p>
        </fieldset>

        <Button
          type="submit"
          disabled={sedangMemuat}
          className="min-h-12 cursor-pointer rounded-xl! text-sm font-semibold text-white! focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-65"
        >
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
                onClick={() => {
                  setSumber("kampus");
                  setGalat("");
                  setGalatLokasi(false);
                }}
                className="min-h-11 cursor-pointer justify-self-start rounded px-1 text-sm font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Pakai pusat kampus saja
              </button>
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
              <p>
                Coba naikkan batas anggaran atau pilih sela waktu yang lebih panjang. Warung yang sedang tutup atau
                terlalu jauh tidak ditampilkan.
              </p>
            </div>
          ) : (
            <p className="text-sm">{hasil.length} menu cocok, diurutkan dari yang paling pas.</p>
          )}
        </div>
        {hasil !== null && hasil.length > 0 && (
          <>
            <ol className="grid gap-2">
              {hasil.map((item, indeks) => (
                <KartuRekomendasi key={item.rekomendasi_id ?? item.menu_item_id} item={item} urutan={indeks + 1} />
              ))}
            </ol>
            {hasil.some((item) => !item.rekomendasi_id) && (
              <p className="text-sm">Pilihan belum bisa disimpan untuk hasil ini. Coba cari lagi.</p>
            )}
            {adaGarisLurus && (
              <p className="text-xs leading-4 text-green/75">
                Jarak dihitung garis lurus dari titik yang kamu pilih (lokasimu atau pusat kampus), bukan lewat jalan, jadi
                perjalanan sebenarnya bisa lebih jauh.
              </p>
            )}
          </>
        )}
      </section>

      <Disclaimer />
    </div>
  );
}
