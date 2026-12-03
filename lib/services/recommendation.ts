/**
 * F4 - Logika Rekomendasi Menu Warung Terdekat.
 *
 * Mengimplementasikan algoritma rekomendasi berjenjang sesuai docs/architecture.md bagian 11.
 * Modul ini berupa fungsi-fungsi murni (pure functions) yang tidak bergantung langsung
 * pada Prisma atau pemanggilan HTTP jaringan, sehingga dapat diuji secara independen.
 */

import { rentangHariWIB } from "../time-wib";
import type { TransportasiRekomendasi } from "../validation/recommendation";
import type { Kesenjangan } from "./nutrition-gap";

export interface Koordinat {
  latitude: number;
  longitude: number;
}

export interface VendorInfo {
  id: string;
  nama_warung: string;
  jenis_vendor?: string | null;
  alamat?: string | null;
  latitude: number;
  longitude: number;
  jam_buka?: string | null; // format "HH:MM" misal "08:00"
  jam_tutup?: string | null; // format "HH:MM" misal "21:00"
}

export interface MenuItemInfo {
  id: string;
  vendor_id: string;
  nama_menu: string;
  estimasi_harga: number;
  estimasi_kalori?: number | null;
  estimasi_protein_g?: number | null;
  estimasi_karbohidrat_g?: number | null;
  estimasi_lemak_g?: number | null;
  sumber_gizi?: string | null;
  tersedia: boolean;
}

export interface KriteriaRekomendasi {
  lokasiPengguna: Koordinat;
  batas_anggaran: number; // Rupiah
  sela_waktu_menit: number; // Menit waktu luang
  waktuSekarang?: Date; // Waktu saat meminta rekomendasi (default: now)
  kesenjanganGizi?: readonly Kesenjangan[]; // Hasil hitung dari nutrition-gap.ts
  kecepatanTempuhKmJam?: number; // Kecepatan khusus, bila diberikan oleh pemanggil.
  transportasi?: TransportasiRekomendasi;
  durasiMakanMenit?: number; // Estimasi waktu pesan + santap (default 25 menit)
  /**
   * Jarak dan waktu tempuh rute sungguhan per vendor_id dari penyedia rute.
   * Saat ini belum ada penyedia yang dipasang, jadi semua vendor memakai
   * estimasi jarak garis lurus (Haversine) -- ditandai lewat `sumber_jarak`
   * di hasil. Vendor yang tidak ada di sini juga jatuh ke Haversine.
   */
  jarakAktual?: ReadonlyMap<string, { jarakMeter: number; waktuTempuhMenit: number }>;
}

export interface RekomendasiMenu {
  menu_item_id: string;
  vendor_id: string;
  nama_warung: string;
  lokasi_warung: Koordinat;
  nama_menu: string;
  estimasi_harga: number;
  estimasi_protein_g: number | null;
  estimasi_kalori: number | null;
  estimasi_karbohidrat_g: number | null;
  estimasi_lemak_g: number | null;
  sumber_gizi: string | null;
  jarak_meter: number;
  waktu_tempuh_satu_arah_menit: number;
  total_waktu_dibutuhkan_menit: number;
  skor: number;
  gizi_disasar: string;
  alasan: string;
  /** "rute" = jarak/waktu rute nyata; "estimasi" = garis lurus (Haversine). */
  sumber_jarak: "rute" | "estimasi";
}

/**
 * Bobot skoring transparan sesuai docs/architecture.md bagian 11 langkah 6:
 * - Gizi: seberapa besar menutup kesenjangan gizi (terutama protein)
 * - Jarak: kedekatan lokasi warung dengan pengguna
 * - Anggaran: efisiensi sisa anggaran
 */
export const BOBOT_REKOMENDASI = {
  gizi: 0.5,
  jarak: 0.25,
  anggaran: 0.25,
} as const;

/** Jari-jari bumi dalam meter */
const EARTH_RADIUS_METERS = 6371000;

/**
 * Menghitung jarak garis lurus antara dua titik koordinat (formula Haversine).
 * Digunakan sebagai penyaring lokasi awal dan fallback bila layanan peta tidak tersedia.
 */
export function hitungJarakHaversine(titikA: Koordinat, titikB: Koordinat): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(titikB.latitude - titikA.latitude);
  const dLon = rad(titikB.longitude - titikA.longitude);

  const lat1 = rad(titikA.latitude);
  const lat2 = rad(titikB.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Mengonversi string waktu "HH:MM" menjadi menit sejak tengah malam (0..1439).
 */
export function menitSejakTengahMalam(jamStr: string): number {
  const parts = jamStr.split(":");
  const jam = parseInt(parts[0] ?? "0", 10);
  const menit = parseInt(parts[1] ?? "0", 10);
  return jam * 60 + menit;
}

/**
 * Mengonversi sebuah instant waktu absolut menjadi menit sejak tengah malam
 * WIB (Asia/Jakarta, UTC+7).
 *
 * `jam_buka`/`jam_tutup` vendor adalah jam dinding WIB (lihat seed.ts dan
 * formatPrismaTime di app/api/recommendations/route.ts, yang membacanya
 * lewat getUTCHours karena driver Postgres menaruh nilai TIME literal di
 * slot UTC). Memakai Date.getHours() di sini SALAH: itu jam lokal proses
 * Node, yang bisa UTC di server produksi (default server cloud dan
 * runner GitHub Actions) walau mesin pengembang kebetulan WIB. Lihat
 * issue #39 untuk reproduksi bug yang ditimbulkan.
 */
export function menitWIBSejakTengahMalam(waktu: Date): number {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = format.formatToParts(waktu);
  const jam = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const menit = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return jam * 60 + menit;
}

/**
 * Memeriksa apakah warung buka pada waktu tertentu.
 * Menangani kasus:
 * 1. Jam buka dan tutup kosong -> dianggap buka (informal)
 * 2. Buka 24 jam (misal 00:00 - 23:59 atau jam_buka == jam_tutup)
 * 3. Jam operasional normal (misal 08:00 - 21:00)
 * 4. Jam operasional melewati tengah malam (misal 17:00 - 02:00)
 */
export function apakahWarungBuka(
  jamBuka?: string | null,
  jamTutup?: string | null,
  waktu: Date = new Date(),
): boolean {
  if (!jamBuka || !jamTutup) {
    return true; // Jika data jam tidak ada, jangan langsung buang
  }

  const buka = menitSejakTengahMalam(jamBuka);
  const tutup = menitSejakTengahMalam(jamTutup);
  const sekarang = menitWIBSejakTengahMalam(waktu);

  // Buka 24 jam atau hampir 24 jam (misal 00:00 s.d 23:59)
  if (buka === tutup || (buka === 0 && tutup >= 1430)) {
    return true;
  }

  if (buka < tutup) {
    // Operasional dalam hari yang sama
    return sekarang >= buka && sekarang <= tutup;
  } else {
    // Operasional melewati tengah malam (misal 17:00 sampai 03:00)
    return sekarang >= buka || sekarang <= tutup;
  }
}

/**
 * Menghitung waktu tempuh satu arah dalam menit berdasarkan jarak meter dan kecepatan km/jam.
 */
export function hitungWaktuTempuhMenit(jarakMeter: number, kecepatanKmJam = 15): number {
  if (jarakMeter <= 0) return 0;
  const jarakKm = jarakMeter / 1000;
  const jam = jarakKm / kecepatanKmJam;
  return Math.ceil(jam * 60);
}

/**
 * Menyusun kalimat penjelasan alasan rekomendasi menu.
 */
function buatKalimatAlasan(proteinG: number | null, adaKekuranganProtein: boolean): string {
  if (proteinG === null) return "Data protein belum tersedia.";
  if (proteinG > 0 && adaKekuranganProtein) {
    return `Membantu memenuhi target protein hari ini. Estimasi ${proteinG.toLocaleString("id-ID")} g per porsi.`;
  }
  return "Sesuai anggaran dan sela waktumu.";
}

/**
 * Algoritma Utama: Menyaring dan memberi skor kandidat menu warung terdekat.
 */
export function dapatkanRekomendasiMenu(
  vendors: readonly VendorInfo[],
  menuItems: readonly MenuItemInfo[],
  kriteria: KriteriaRekomendasi,
  jumlahRekomendasi = 5,
): RekomendasiMenu[] {
  const waktuSekarang = kriteria.waktuSekarang ?? new Date();
  const durasiMakan = kriteria.durasiMakanMenit ?? 25;
  const kecepatanAcuan = kriteria.transportasi === "kendaraan" ? 15 : 4;

  // 1. Tentukan zat gizi utama yang paling dibutuhkan (prioritas protein)
  const gapProtein = kriteria.kesenjanganGizi?.find((g) => g.zat === "protein_g");
  // Acuan skoring umum tetap dipakai saat tidak ada data personalisasi.
  const proteinTarget = Math.max(gapProtein?.kurang ?? 20, 1);
  const adaKekuranganProtein = gapProtein !== undefined && gapProtein.kurang > 0;

  // Peta vendor berdasarkan ID untuk lookup cepat
  const vendorMap = new Map<string, VendorInfo>();
  for (const v of vendors) {
    vendorMap.set(v.id, v);
  }

  // 2. Tahap Eliminasi & Penyaringan
  const kandidatMenu: Array<{
    menu: MenuItemInfo;
    vendor: VendorInfo;
    jarakMeter: number;
    waktuTempuhSatuArah: number;
    totalWaktu: number;
    sumberJarak: "rute" | "estimasi";
  }> = [];

  for (const menu of menuItems) {
    // Saring ketersediaan menu
    if (!menu.tersedia) continue;

    // Saring batas anggaran
    if (menu.estimasi_harga > kriteria.batas_anggaran) continue;

    const vendor = vendorMap.get(menu.vendor_id);
    if (!vendor) continue;

    // Saring jam operasional warung
    if (!apakahWarungBuka(vendor.jam_buka, vendor.jam_tutup, waktuSekarang)) {
      continue;
    }

    // Saring jarak dan waktu tempuh. Pakai hasil rute sungguhan jika ada,
    // jatuh ke estimasi garis lurus jika tidak (docs/architecture.md bagian
    // 11 langkah 3 dan bagian 15).
    const nyata = kriteria.jarakAktual?.get(vendor.id);
    const sumberJarak: "rute" | "estimasi" = nyata ? "rute" : "estimasi";

    const jarakMeter =
      nyata?.jarakMeter ??
      hitungJarakHaversine(kriteria.lokasiPengguna, {
        latitude: vendor.latitude,
        longitude: vendor.longitude,
      });

    // Cadangan 30% untuk jarak rute yang memutar pada kedua pilihan transportasi.
    const waktuTempuhSatuArah = nyata?.waktuTempuhMenit ?? (kriteria.kecepatanTempuhKmJam === undefined
      ? hitungWaktuTempuhMenit(jarakMeter * 1.3, kecepatanAcuan)
      : hitungWaktuTempuhMenit(jarakMeter, kriteria.kecepatanTempuhKmJam));
    // Waktu pulang pergi + waktu makan
    const totalWaktu = waktuTempuhSatuArah * 2 + durasiMakan;

    // Saring sela waktu kuliah
    if (totalWaktu > kriteria.sela_waktu_menit) {
      continue;
    }

    kandidatMenu.push({
      menu,
      vendor,
      jarakMeter,
      waktuTempuhSatuArah,
      totalWaktu,
      sumberJarak,
    });
  }

  if (kandidatMenu.length === 0) {
    return [];
  }

  // 3. Tahap Normalisasi dan Skoring Multi-Kriteria
  // Cari nilai ekstrem untuk normalisasi skala (0..1)
  const maxJarak = Math.max(...kandidatMenu.map((k) => k.jarakMeter), 1);

  const menuTerskor = kandidatMenu.map((item) => {
    const protein = item.menu.estimasi_protein_g ?? null;

    // Skor Gizi: rasio kontribusi protein terhadap kekurangan, dibatasi maks 1.0
    const skorGizi = Math.min(1, (protein ?? 0) / proteinTarget);

    // Skor Jarak: semakin dekat semakin tinggi (1 = tepat di lokasi, 0 = jarak terjauh)
    const skorJarak = Math.max(0, 1 - item.jarakMeter / maxJarak);

    // Skor Anggaran: semakin hemat (sisa anggaran lebih banyak), skor semakin tinggi
    const sisaAnggaran = Math.max(0, kriteria.batas_anggaran - item.menu.estimasi_harga);
    const skorAnggaran = kriteria.batas_anggaran > 0 ? sisaAnggaran / kriteria.batas_anggaran : 0;

    // Hitung total skor tertimbang
    const totalSkor =
      BOBOT_REKOMENDASI.gizi * skorGizi +
      BOBOT_REKOMENDASI.jarak * skorJarak +
      BOBOT_REKOMENDASI.anggaran * skorAnggaran;

    return {
      menu_item_id: item.menu.id,
      vendor_id: item.vendor.id,
      nama_warung: item.vendor.nama_warung,
      lokasi_warung: { latitude: item.vendor.latitude, longitude: item.vendor.longitude },
      nama_menu: item.menu.nama_menu,
      estimasi_harga: item.menu.estimasi_harga,
      estimasi_protein_g: protein,
      estimasi_kalori: item.menu.estimasi_kalori ?? null,
      estimasi_karbohidrat_g: item.menu.estimasi_karbohidrat_g ?? null,
      estimasi_lemak_g: item.menu.estimasi_lemak_g ?? null,
      sumber_gizi: item.menu.sumber_gizi ?? null,
      jarak_meter: item.jarakMeter,
      waktu_tempuh_satu_arah_menit: item.waktuTempuhSatuArah,
      total_waktu_dibutuhkan_menit: item.totalWaktu,
      skor: Math.round(totalSkor * 1000) / 1000,
      gizi_disasar: "protein",
      alasan: buatKalimatAlasan(protein, adaKekuranganProtein),
      sumber_jarak: item.sumberJarak,
    };
  });

  // 4. Urutkan berdasarkan skor tertinggi dan batasi jumlah rekomendasi
  return menuTerskor.sort((a, b) => b.skor - a.skor).slice(0, jumlahRekomendasi);
}

export interface JadwalSelaInput {
  mata_kuliah: string;
  hari: number; // 1 = Senin .. 7 = Minggu
  jam_mulai: string | null; // "HH:MM" WIB
  jam_selesai: string | null; // "HH:MM" WIB
}

export type HasilSelaJadwal =
  | {
      ok: true;
      sela_waktu_menit: number;
      sumber_sela: "jadwal_kuliah" | "bebas_hari_ini";
      kelas_berikutnya: { mata_kuliah: string; jam_mulai: string } | null;
    }
  | {
      ok: false;
      kode: "NO_SCHEDULE" | "IN_CLASS" | "GAP_TOO_SHORT";
      pesan: string;
    };

/**
 * Menghitung sela waktu luang (menit) berdasarkan jadwal kuliah hari ini (WIB).
 * Dipakai saat pengguna mengosongkan `sela_waktu_menit` di permintaan rekomendasi.
 */
export function hitungSelaDariJadwal(
  jadwal: readonly JadwalSelaInput[],
  waktuSekarang: Date = new Date(),
): HasilSelaJadwal {
  if (jadwal.length === 0) {
    return {
      ok: false,
      kode: "NO_SCHEDULE",
      pesan: "Belum ada jadwal kuliah. Tambahkan jadwal di Profil atau pilih sela waktu manual.",
    };
  }

  const { tanggal } = rentangHariWIB(waktuSekarang);
  const hariIni = new Date(`${tanggal}T00:00:00Z`).getUTCDay() || 7;
  const menitSekarang = menitWIBSejakTengahMalam(waktuSekarang);

  const jadwalHariIni = jadwal
    .filter(
      (k): k is JadwalSelaInput & { jam_mulai: string; jam_selesai: string } =>
        k.hari === hariIni && Boolean(k.jam_mulai) && Boolean(k.jam_selesai),
    )
    .map((k) => ({
      mata_kuliah: k.mata_kuliah,
      jam_mulai: k.jam_mulai,
      jam_selesai: k.jam_selesai,
      mulai: menitSejakTengahMalam(k.jam_mulai),
      selesai: menitSejakTengahMalam(k.jam_selesai),
    }))
    .sort((a, b) => a.mulai - b.mulai || a.selesai - b.selesai);

  const sedangBerlangsung = jadwalHariIni.find(
    (k) => k.mulai <= menitSekarang && menitSekarang < k.selesai,
  );
  if (sedangBerlangsung) {
    return {
      ok: false,
      kode: "IN_CLASS",
      pesan: `Saat ini sedang jam kuliah (${sedangBerlangsung.mata_kuliah} sampai ${sedangBerlangsung.jam_selesai}). Pilih sela waktu manual jika tetap ingin mencari.`,
    };
  }

  const berikutnya = jadwalHariIni.find((k) => k.mulai > menitSekarang);
  if (!berikutnya) {
    return {
      ok: true,
      sela_waktu_menit: 480,
      sumber_sela: "bebas_hari_ini",
      kelas_berikutnya: null,
    };
  }

  const selisih = berikutnya.mulai - menitSekarang;
  if (selisih < 5) {
    return {
      ok: false,
      kode: "GAP_TOO_SHORT",
      pesan: `Kelas berikutnya (${berikutnya.mata_kuliah}) dimulai dalam ${selisih} menit. Pilih sela waktu manual jika tetap ingin mencari.`,
    };
  }

  return {
    ok: true,
    sela_waktu_menit: Math.min(480, selisih),
    sumber_sela: "jadwal_kuliah",
    kelas_berikutnya: { mata_kuliah: berikutnya.mata_kuliah, jam_mulai: berikutnya.jam_mulai },
  };
}
