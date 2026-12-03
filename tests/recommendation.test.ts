import { describe, expect, it } from "vitest";

import {
  apakahWarungBuka,
  dapatkanRekomendasiMenu,
  hitungJarakHaversine,
  hitungSelaDariJadwal,
  hitungWaktuTempuhMenit,
  menitWIBSejakTengahMalam,
  type MenuItemInfo,
  type VendorInfo,
} from "@/lib/services/recommendation";
import { giziPorsiTkpi } from "@/prisma/gizi-menu-tkpi";
import { giziPorsiUmum } from "@/prisma/gizi-menu-umum";

it("memperkirakan karbohidrat dari sisa energi dan menandai sumbernya", () => {
  expect(giziPorsiUmum(450, 9, 16)).toEqual({
    estimasi_kalori: 450,
    estimasi_protein_g: 9,
    estimasi_lemak_g: 16,
    estimasi_karbohidrat_g: 68,
    sumber_gizi: "Perkiraan umum",
  });
});

it("mempertahankan nol untuk air dan menolak takaran yang melebihi energi", () => {
  expect(giziPorsiUmum(0, 0, 0)).toMatchObject({ estimasi_karbohidrat_g: 0, estimasi_lemak_g: 0 });
  expect(() => giziPorsiUmum(50, 10, 10)).toThrow(RangeError);
});

it("menjumlahkan data gizi TKPI sesuai berat setiap bahan", () => {
  expect(giziPorsiTkpi({ AP001: 150, FP041: 100 })).toEqual({
    estimasi_kalori: 438,
    estimasi_protein_g: 17.5,
    estimasi_lemak_g: 10.1,
    estimasi_karbohidrat_g: 67.2,
    sumber_gizi: "TKPI 2020",
  });
});

// Mock data warung dekat DTETI UGM (-7.7667, 110.3774)
const mockVendors: VendorInfo[] = [
  {
    id: "v1",
    nama_warung: "Warmindo Pamungkas",
    latitude: -7.7634,
    longitude: 110.3736,
    jam_buka: "00:00",
    jam_tutup: "23:59",
  },
  {
    id: "v2",
    nama_warung: "Ayam Goreng Ninit",
    latitude: -7.7632,
    longitude: 110.3734,
    jam_buka: "09:00",
    jam_tutup: "17:00",
  },
  {
    id: "v3",
    nama_warung: "Warung Malam Pogung",
    latitude: -7.7638,
    longitude: 110.3743,
    jam_buka: "18:00",
    jam_tutup: "02:00",
  },
  {
    id: "v-jauh",
    nama_warung: "Warung Luar Kota",
    latitude: -7.85,
    longitude: 110.45,
    jam_buka: "08:00",
    jam_tutup: "21:00",
  },
];

const mockMenuItems: MenuItemInfo[] = [
  {
    id: "m1",
    vendor_id: "v1",
    nama_menu: "Orak Arik Telur",
    estimasi_harga: 10000,
    estimasi_protein_g: 12,
    tersedia: true,
  },
  {
    id: "m2",
    vendor_id: "v1",
    nama_menu: "Nasi Goreng Spesial",
    estimasi_harga: 25000, // Mahal
    estimasi_protein_g: 15,
    tersedia: true,
  },
  {
    id: "m3",
    vendor_id: "v2",
    nama_menu: "Nasi Ayam Bakar",
    estimasi_harga: 18000,
    estimasi_protein_g: 24, // Protein tinggi
    tersedia: true,
  },
  {
    id: "m4",
    vendor_id: "v2",
    nama_menu: "Nasi Lele Goreng (Habis)",
    estimasi_harga: 16000,
    estimasi_protein_g: 18,
    tersedia: false, // Tidak tersedia
  },
  {
    id: "m5",
    vendor_id: "v3",
    nama_menu: "Nasi Telur Dadar Malam",
    estimasi_harga: 12000,
    estimasi_protein_g: 13,
    tersedia: true,
  },
  {
    id: "m6",
    vendor_id: "v-jauh",
    nama_menu: "Menu Warung Jauh",
    estimasi_harga: 12000,
    estimasi_protein_g: 15,
    tersedia: true,
  },
];

const lokasiUGM = { latitude: -7.7667, longitude: 110.3774 };

describe("hitungJarakHaversine", () => {
  it("mengembalikan 0 untuk titik yang persis sama", () => {
    const titik = { latitude: -7.7667, longitude: 110.3774 };
    expect(hitungJarakHaversine(titik, titik)).toBe(0);
  });

  it("menghitung jarak perkiraan dengan benar antar koordinat sekitar kampus", () => {
    const dteti = { latitude: -7.7667, longitude: 110.3774 };
    const warmindo = { latitude: -7.7634, longitude: 110.3736 };
    const jarak = hitungJarakHaversine(dteti, warmindo);

    // Sekitar 500 sampai 700 meter
    expect(jarak).toBeGreaterThan(400);
    expect(jarak).toBeLessThan(750);
  });
});

describe("apakahWarungBuka", () => {
  it("mengembalikan true untuk warung 24 jam", () => {
    const siang = new Date("2026-09-24T13:00:00+07:00");
    expect(apakahWarungBuka("00:00", "23:59", siang)).toBe(true);
  });

  it("mengecek jam operasional normal", () => {
    const siang = new Date("2026-09-24T12:00:00+07:00");
    const malam = new Date("2026-09-24T20:00:00+07:00");

    expect(apakahWarungBuka("09:00", "17:00", siang)).toBe(true);
    expect(apakahWarungBuka("09:00", "17:00", malam)).toBe(false);
  });

  it("mengecek jam operasional melewati tengah malam", () => {
    const malam = new Date("2026-09-24T23:30:00+07:00");
    const diniHari = new Date("2026-09-24T01:30:00+07:00");
    const pagi = new Date("2026-09-24T08:00:00+07:00");

    expect(apakahWarungBuka("18:00", "02:00", malam)).toBe(true);
    expect(apakahWarungBuka("18:00", "02:00", diniHari)).toBe(true);
    expect(apakahWarungBuka("18:00", "02:00", pagi)).toBe(false);
  });

  it("mengembalikan true jika jam tidak terdata", () => {
    expect(apakahWarungBuka(null, null)).toBe(true);
  });

  it("tetap benar untuk instant yang sama walau TZ proses Node berbeda (regresi #39)", () => {
    // 2026-10-04T07:00:00Z == 14:00 WIB, jam operasional jelas untuk warung
    // 08:00-20:00. Dulu apakahWarungBuka memakai Date.getHours() (jam lokal
    // PROSES, bukan jam dinding WIB), yang sama persis dengan jam dinding WIB
    // hanya kalau TZ proses kebetulan Asia/Jakarta -- ini kebetulan benar di
    // mesin pengembang tapi salah di Azure App Service/CI (TZ=UTC default).
    // Instant di sini sengaja fixed (bukan "new Date()") supaya hasilnya
    // deterministik di TZ proses mana pun saat menjalankan test ini.
    const jam2SiangWIB = new Date("2026-10-04T07:00:00.000Z");
    expect(apakahWarungBuka("08:00", "20:00", jam2SiangWIB)).toBe(true);
  });
});

describe("menitWIBSejakTengahMalam", () => {
  it("mengonversi instant UTC ke menit sejak tengah malam WIB (UTC+7)", () => {
    // 17:00 UTC == 00:00 WIB keesokan harinya
    expect(menitWIBSejakTengahMalam(new Date("2026-10-04T17:00:00.000Z"))).toBe(0);
    // 00:00 UTC == 07:00 WIB
    expect(menitWIBSejakTengahMalam(new Date("2026-10-04T00:00:00.000Z"))).toBe(7 * 60);
  });
});

describe("hitungWaktuTempuhMenit", () => {
  it("menghitung estimasi waktu tempuh secara proporsional", () => {
    // 1500m pada 15 km/jam = 0.1 jam = 6 menit
    expect(hitungWaktuTempuhMenit(1500, 15)).toBe(6);
    expect(hitungWaktuTempuhMenit(0)).toBe(0);
  });
});

describe("dapatkanRekomendasiMenu", () => {
  it("menyaring warung yang muat dengan kecepatan lama tetapi tidak muat bila berjalan kaki", () => {
    const vendor = { ...mockVendors[0], latitude: lokasiUGM.latitude + 0.009, longitude: lokasiUGM.longitude };
    const kriteria = {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 20000,
      sela_waktu_menit: 45,
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
    };
    expect(dapatkanRekomendasiMenu([vendor], [mockMenuItems[0]], kriteria)).toEqual([]);
    expect(dapatkanRekomendasiMenu([vendor], [mockMenuItems[0]], { ...kriteria, kecepatanTempuhKmJam: 15 }))
      .toHaveLength(1);
  });

  it("menyaring menu di atas batas anggaran", () => {
    const hasil = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 15000, // m2 (Rp25.000) dan m3 (Rp18.000) harus tersaring keluar
      sela_waktu_menit: 60,
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
    });

    const ids = hasil.map((h) => h.menu_item_id);
    expect(ids).not.toContain("m2");
    expect(ids).not.toContain("m3");
    expect(ids).toContain("m1");
  });

  it("menyaring menu yang tidak tersedia (habis)", () => {
    const hasil = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 30000,
      sela_waktu_menit: 60,
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
    });

    const ids = hasil.map((h) => h.menu_item_id);
    expect(ids).not.toContain("m4"); // m4 tersedia: false
  });

  it("menyaring warung yang sedang tutup", () => {
    // Pada jam 12:00 siang, Warung Malam (v3) tutup
    const hasilSiang = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 30000,
      sela_waktu_menit: 60,
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
    });

    const idsSiang = hasilSiang.map((h) => h.menu_item_id);
    expect(idsSiang).not.toContain("m5"); // Milik v3

    // Pada jam 21:00 malam, v2 tutup, v3 buka
    const hasilMalam = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 30000,
      sela_waktu_menit: 60,
      waktuSekarang: new Date("2026-09-24T21:00:00+07:00"),
    });

    const idsMalam = hasilMalam.map((h) => h.menu_item_id);
    expect(idsMalam).not.toContain("m3"); // Milik v2
    expect(idsMalam).toContain("m5"); // Milik v3
  });

  it("menandai sumber_jarak 'estimasi' bila tidak ada data rute", () => {
    const hasil = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 30000,
      sela_waktu_menit: 60,
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
    });

    expect(hasil.length).toBeGreaterThan(0);
    for (const r of hasil) {
      expect(r.sumber_jarak).toBe("estimasi");
    }
  });

  it("memakai jarak dan waktu tempuh rute saat tersedia (jarakAktual), bukan Haversine", () => {
    // v1 sungguhan cuma 5m dari pengguna menurut rute sungguhan (jalan
    // memutar, bukan garis lurus) -- jauh berbeda dari estimasi Haversine.
    const hasil = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 30000,
      sela_waktu_menit: 60,
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
      jarakAktual: new Map([["v1", { jarakMeter: 5, waktuTempuhMenit: 1 }]]),
    });

    const m1 = hasil.find((h) => h.menu_item_id === "m1");
    expect(m1?.sumber_jarak).toBe("rute");
    expect(m1?.jarak_meter).toBe(5);
    expect(m1?.waktu_tempuh_satu_arah_menit).toBe(1);

    // Vendor lain yang tidak ada di jarakAktual tetap jatuh ke estimasi
    const m3 = hasil.find((h) => h.menu_item_id === "m3");
    expect(m3?.sumber_jarak).toBe("estimasi");
  });

  it("menyaring warung yang waktu tempuhnya melebihi sela waktu kuliah", () => {
    const hasil = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 30000,
      sela_waktu_menit: 45, // Hanya cukup untuk warung dekat
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
    });

    const ids = hasil.map((h) => h.menu_item_id);
    expect(ids).not.toContain("m6"); // Warung Luar Kota (v-jauh)
  });

  it("memberi peringkat lebih tinggi untuk menu dengan protein tinggi dan harga hemat", () => {
    const hasil = dapatkanRekomendasiMenu(mockVendors, mockMenuItems, {
      lokasiPengguna: lokasiUGM,
      batas_anggaran: 20000,
      sela_waktu_menit: 60,
      waktuSekarang: new Date("2026-09-24T12:00:00+07:00"),
      kesenjanganGizi: [
        {
          zat: "protein_g",
          target: 60,
          asupan: 20,
          kurang: 40,
          rasio: 0.33,
        },
      ],
    });

    expect(hasil.length).toBeGreaterThan(0);
    // Menu harus terurut berdasarkan skor menurun
    for (let i = 0; i < hasil.length - 1; i++) {
      expect(hasil[i]!.skor).toBeGreaterThanOrEqual(hasil[i + 1]!.skor);
    }

    // Menu dengan protein tertinggi (Nasi Ayam Bakar - 24g protein) menempati peringkat teratas
    expect(hasil[0]?.nama_menu).toBe("Nasi Ayam Bakar");
    expect(hasil[0]?.nama_warung).toBe("Ayam Goreng Ninit");
    expect(hasil[0]?.alasan).toBe("Membantu memenuhi target protein hari ini. Estimasi 24 g per porsi.");
    expect(hasil[1]?.nama_warung).toBe("Warmindo Pamungkas");
  });
});

describe("hitungSelaDariJadwal", () => {
  const jadwal = [
    { mata_kuliah: "Algoritma", hari: 4, jam_mulai: "08:00", jam_selesai: "10:00" },
    { mata_kuliah: "Basis Data", hari: 4, jam_mulai: "11:15", jam_selesai: "13:00" },
    { mata_kuliah: "Jaringan", hari: 5, jam_mulai: "09:00", jam_selesai: "11:00" },
  ];

  it("menolak bila pengguna belum punya jadwal sama sekali", () => {
    const hasil = hitungSelaDariJadwal([], new Date("2026-09-24T10:30:00+07:00"));
    expect(hasil).toMatchObject({ ok: false, kode: "NO_SCHEDULE" });
  });

  it("menghitung sela menuju kelas berikutnya pada hari yang sama (WIB)", () => {
    // Kamis 2026-09-24 pukul 10:15 WIB (03:15 UTC) -> sebelum Basis Data 11:15 (60 menit)
    const hasil = hitungSelaDariJadwal(jadwal, new Date("2026-09-24T03:15:00.000Z"));
    expect(hasil).toEqual({
      ok: true,
      sela_waktu_menit: 60,
      sumber_sela: "jadwal_kuliah",
      kelas_berikutnya: { mata_kuliah: "Basis Data", jam_mulai: "11:15" },
    });
  });

  it("membatasi sela maksimal 480 menit bila kelas masih sangat lama", () => {
    // Kamis 01:00 WIB (Rabu 18:00 UTC) -> ke kelas 11:00 WIB (600 menit -> 480)
    const hasil = hitungSelaDariJadwal(
      [{ mata_kuliah: "Siang", hari: 4, jam_mulai: "11:00", jam_selesai: "12:00" }],
      new Date("2026-09-23T18:00:00.000Z"),
    );
    expect(hasil).toMatchObject({ ok: true, sela_waktu_menit: 480, sumber_sela: "jadwal_kuliah" });
  });

  it("mengembalikan IN_CLASS saat jam sekarang berada di dalam jadwal kuliah", () => {
    const hasil = hitungSelaDariJadwal(jadwal, new Date("2026-09-24T09:00:00+07:00"));
    expect(hasil).toMatchObject({ ok: false, kode: "IN_CLASS" });
  });

  it("mengembalikan GAP_TOO_SHORT bila kelas berikutnya kurang dari 5 menit lagi", () => {
    const hasil = hitungSelaDariJadwal(jadwal, new Date("2026-09-24T11:12:00+07:00"));
    expect(hasil).toMatchObject({ ok: false, kode: "GAP_TOO_SHORT" });
  });

  it("mengembalikan bebas_hari_ini bila punya jadwal tapi tidak ada kelas lagi hari ini", () => {
    const selesaiHariIni = hitungSelaDariJadwal(jadwal, new Date("2026-09-24T14:00:00+07:00"));
    expect(selesaiHariIni).toEqual({
      ok: true,
      sela_waktu_menit: 480,
      sumber_sela: "bebas_hari_ini",
      kelas_berikutnya: null,
    });

    // Sabtu (hari 6), jadwal hanya Kamis & Jumat
    const hariKosong = hitungSelaDariJadwal(jadwal, new Date("2026-09-26T10:00:00+07:00"));
    expect(hariKosong).toEqual({
      ok: true,
      sela_waktu_menit: 480,
      sumber_sela: "bebas_hari_ini",
      kelas_berikutnya: null,
    });
  });
});
