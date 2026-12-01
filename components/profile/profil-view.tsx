"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";

import ProfilEditor, { type ModeEditor } from "@/components/profile/profil-editor";
import Button from "@/components/ui/button";
import { hapusJadwal, muatJadwal, muatProfil, NAMA_HARI, type DataProfil, type Jadwal } from "@/lib/profile-client";
import type { StatistikProfil } from "@/lib/services/profile-stats";

const card = "rounded-3xl bg-white p-4 ring-1 ring-green/50 ring-inset";
const fokus = "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2";
const formatAngka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const target = [
  ["Protein", "protein_target_g", "g"],
  ["Karbohidrat", "karbohidrat_target_g", "g"],
  ["Lemak", "lemak_target_g", "g"],
  ["Zat besi", "zat_besi_target_mg", "mg"],
] as const;
const statistikTiles = [
  { key: "beruntun", label: "hari berturut-turut", icon: "fire", size: 22 },
  { key: "total", label: "total pencatatan", icon: "meal", size: 24 },
] as const;

export default function ProfilView({
  statistik,
  profilAwal = null,
  jadwalAwal = null,
}: {
  statistik: StatistikProfil | null;
  /** Profil yang sudah dimuat di server; null bila gagal, lalu klien memuat sendiri. */
  profilAwal?: DataProfil | null;
  jadwalAwal?: Jadwal[] | null;
}) {
  const router = useRouter();
  const [data, setData] = useState<DataProfil | null>(profilAwal);
  const [percobaan, setPercobaan] = useState(0);
  const [galat, setGalat] = useState("");
  const [pesan, setPesan] = useState("");
  const [mode, setMode] = useState<ModeEditor | null>(null);
  const [keluar, setKeluar] = useState(false);
  const [galatKeluar, setGalatKeluar] = useState("");
  const [jadwal, setJadwal] = useState<Jadwal[] | null>(jadwalAwal);
  const [galatJadwal, setGalatJadwal] = useState("");
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<string | null>(null);
  const [menghapus, setMenghapus] = useState<string | null>(null);

  useEffect(() => {
    // Data dari server sudah ada: tidak perlu fetch ulang saat mount.
    // Tombol "Coba lagi" menaikkan `percobaan` dan tetap memuat dari API.
    if (percobaan === 0 && profilAwal) return;
    const controller = new AbortController();
    muatProfil(controller.signal).then(setData).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setGalat(error instanceof Error ? error.message : "Profil gagal dimuat.");
      }
    });
    return () => controller.abort();
  }, [percobaan, profilAwal]);

  useEffect(() => {
    // Kembali lewat tombol "back" bisa memulihkan halaman dari bfcache dengan
    // state "Sedang keluar…" yang basi.
    const pulihkan = (event: PageTransitionEvent) => {
      if (event.persisted) setKeluar(false);
    };
    window.addEventListener("pageshow", pulihkan);
    return () => window.removeEventListener("pageshow", pulihkan);
  }, []);

  useEffect(() => {
    if (jadwalAwal) return;
    const controller = new AbortController();
    muatJadwal(controller.signal).then((hasil) => setJadwal(hasil.schedules)).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setGalatJadwal(error instanceof Error ? error.message : "Jadwal gagal dimuat.");
      }
    });
    return () => controller.abort();
  }, [jadwalAwal]);

  async function muatUlangJadwal() {
    try {
      setJadwal((await muatJadwal()).schedules);
      setGalatJadwal("");
    } catch (error) {
      setGalatJadwal(error instanceof Error ? error.message : "Jadwal gagal dimuat.");
    }
  }

  async function hapus(id: string) {
    setMenghapus(id);
    setGalatJadwal("");
    try {
      await hapusJadwal(id);
      setKonfirmasiHapus(null);
      setPesan("Jadwal berhasil dihapus.");
      await muatUlangJadwal();
    } catch (error) {
      setGalatJadwal(error instanceof Error ? error.message : "Jadwal gagal dihapus.");
    } finally {
      setMenghapus(null);
    }
  }

  async function logout() {
    setKeluar(true);
    setPesan("");
    setGalatKeluar("");
    try {
      // Tanpa redirect otomatis: pindah halaman hanya setelah keluar benar-benar
      // berhasil, jadi kegagalan (jaringan putus, balasan bukan JSON) tidak
      // meninggalkan tombol macet di "Sedang keluar…".
      const hasil = await signOut({ redirect: false, redirectTo: "/login" });
      if (!hasil) throw new Error("Respons keluar kosong.");
      router.replace("/login");
      router.refresh();
    } catch {
      setGalatKeluar("Logout gagal. Periksa koneksi, lalu coba lagi.");
      setKeluar(false);
    }
  }

  function bukaEditor(editor: ModeEditor) {
    setPesan("");
    setMode(editor);
  }

  return (
    <>
      <h1 className="mb-3.5 text-[28px] leading-[42px] font-bold text-orange">Profil</h1>
      <div className="space-y-3">
        <section aria-label="Profil pengguna" className="space-y-2.5 rounded-3xl bg-green-light p-4 ring-1 ring-green/50 ring-inset">
          <div className="flex items-center justify-between gap-2">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[#9b9b9b]">
              <Image src="/assets/profil/user.svg" alt="" width={32} height={32} />
            </span>
            <button
              type="button"
              disabled={!data}
              onClick={() => bukaEditor("profil")}
              className={`${fokus} inline-flex min-h-10 items-center gap-2 rounded-xl bg-orange px-4 py-2.5 text-sm font-semibold text-cream underline hover:brightness-95 disabled:cursor-default disabled:opacity-60`}
            >
              <Image src="/assets/profil/edit.svg" alt="" width={16} height={16} />
              Ubah Profil
            </button>
          </div>
          {data ? (
            <div className="space-y-1 [overflow-wrap:anywhere]">
              <h2 className="text-xl leading-7 font-bold">{data.user.nama}</h2>
              <p className="text-[13px] leading-[19px]">{data.user.email}</p>
            </div>
          ) : galat ? (
            <div className="text-sm">
              <p role="alert">{galat}</p>
              <button type="button" className={`${fokus} mt-1 underline`} onClick={() => { setGalat(""); setPercobaan((n) => n + 1); }}>Coba lagi</button>
            </div>
          ) : <p role="status" className="min-h-[51px] animate-pulse text-sm">Memuat profil…</p>}
        </section>

        <section aria-labelledby="target-profil" className={`${card} grid gap-2.5 pb-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <h2 id="target-profil" className="text-lg font-bold">Target Harian</h2>
            <button
              type="button"
              disabled={!data}
              aria-label="Ubah target harian"
              className={`${fokus} text-sm font-semibold text-orange underline disabled:cursor-default disabled:opacity-60`}
              onClick={() => bukaEditor("target")}
            >
              Ubah
            </button>
          </div>
          <dl className="grid gap-2">
            {target.map(([label, key, satuan]) => (
              <div key={key} className="flex items-center justify-between gap-2">
                <dt className="font-medium">{label}</dt>
                <dd className="grid min-h-[30px] min-w-[100px] place-items-center rounded-lg bg-green-light px-2 text-sm font-semibold">
                  {data?.nutrition_target ? `${formatAngka.format(data.nutrition_target[key])} ${satuan}` : "—"}
                </dd>
              </div>
            ))}
          </dl>
          {data?.nutrition_target && (
            <p className="text-xs">Perkiraan kebutuhan energi: {formatAngka.format(data.nutrition_target.kalori_target)} kkal per hari (angka pendukung).</p>
          )}
          {data && !data.nutrition_target && <p className="pb-2 text-xs">Lengkapi data tubuh untuk menghitung target harian.</p>}
        </section>

        <section aria-labelledby="jadwal-profil" className={`${card} grid gap-2`}>
          <h2 id="jadwal-profil" className="text-lg font-bold">Input Jadwal</h2>
          <button
            type="button"
            aria-label="Tambah jadwal kuliah"
            className={`${fokus} grid min-h-10 place-items-center rounded-2xl bg-cream hover:brightness-95`}
            onClick={() => bukaEditor("jadwal")}
          >
            <Image src="/assets/profil/calendar.svg" alt="" width={32} height={32} />
          </button>
          {galatJadwal && <p role="alert" className="text-sm">{galatJadwal}</p>}
          {jadwal === null ? (
            !galatJadwal && <p role="status" className="text-sm">Memuat jadwal…</p>
          ) : jadwal.length === 0 ? (
            <p className="text-sm">Belum ada jadwal</p>
          ) : (
            <ul className="grid gap-2">
              {jadwal.map((kelas) => {
                const hari = NAMA_HARI[kelas.hari - 1] ?? `Hari ${kelas.hari}`;
                const sedangHapus = menghapus === kelas.id;
                return (
                  <li key={kelas.id} className="grid gap-2 rounded-2xl bg-green-light px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <p className="font-semibold">{kelas.mata_kuliah}</p>
                        <p className="text-xs">
                          {hari}, {kelas.jam_mulai ?? "--:--"}–{kelas.jam_selesai ?? "--:--"}
                          {kelas.lokasi_ruang ? ` · ${kelas.lokasi_ruang}` : ""}
                        </p>
                      </div>
                      {konfirmasiHapus !== kelas.id && (
                        <button
                          type="button"
                          aria-label={`Hapus jadwal ${kelas.mata_kuliah}, ${hari}`}
                          disabled={menghapus !== null}
                          onClick={() => setKonfirmasiHapus(kelas.id)}
                          className={`${fokus} shrink-0 text-sm font-semibold text-orange underline disabled:cursor-default disabled:opacity-60`}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                    {konfirmasiHapus === kelas.id && (
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span>Hapus jadwal ini?</span>
                        <button
                          type="button"
                          aria-label={`Ya, hapus jadwal ${kelas.mata_kuliah}, ${hari}`}
                          disabled={menghapus !== null}
                          onClick={() => void hapus(kelas.id)}
                          className={`${fokus} font-semibold text-orange underline disabled:cursor-default disabled:opacity-60`}
                        >
                          {sedangHapus ? "Menghapus…" : "Ya, hapus"}
                        </button>
                        <button
                          type="button"
                          disabled={menghapus !== null}
                          onClick={() => setKonfirmasiHapus(null)}
                          className={`${fokus} underline disabled:cursor-default disabled:opacity-60`}
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="statistik-profil" className={`${card} grid gap-2`}>
          <h2 id="statistik-profil" className="text-lg font-bold">Statistik</h2>
          <dl className="grid grid-cols-2 gap-2 sm:gap-4 min-[360px]:gap-4">
            {statistikTiles.map(({ key, label, icon, size }) => (
              <div key={key} className="flex min-h-[84px] min-w-0 items-center gap-1.5 rounded-2xl bg-green-light px-2.5 py-1.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-cream">
                  <Image src={`/assets/profil/${icon}.svg`} alt="" width={size} height={size} />
                </span>
                <div className="flex min-w-0 flex-col-reverse gap-0.5">
                  <dt className="max-w-[83px] text-[11px] leading-4 font-medium [overflow-wrap:anywhere]">{label}</dt>
                  <dd className="text-center text-2xl font-bold [overflow-wrap:anywhere]">{statistik ? formatAngka.format(statistik[key]) : "—"}</dd>
                </div>
              </div>
            ))}
          </dl>
          {!statistik && <p className="text-xs">Statistik belum bisa dimuat.</p>}
        </section>
      </div>

      {pesan && <p role="status" className="mt-3 text-sm">{pesan}</p>}
      {galatKeluar && <p role="alert" className="mt-3 text-sm">{galatKeluar}</p>}
      <Button type="button" disabled={keluar} onClick={() => void logout()} className={`${fokus} mt-4 h-[46px]! rounded-2xl! bg-orange! font-bold hover:brightness-95 disabled:opacity-60`}>
        {keluar ? "Sedang keluar…" : "Logout"}
      </Button>
      {mode && <ProfilEditor mode={mode} pengguna={data?.user} onClose={() => setMode(null)} onSaved={(hasil) => {
        if (hasil) setData(hasil);
        setPesan(mode === "jadwal" ? "Jadwal berhasil ditambahkan." : "Perubahan berhasil disimpan.");
        if (mode === "jadwal") void muatUlangJadwal();
        // Nama di sesi sudah disegarkan server; muat ulang agar sapaan di halaman lain ikut berubah.
        if (mode === "profil") router.refresh();
        setMode(null);
      }} />}
    </>
  );
}
