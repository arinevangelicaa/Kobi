import { describe, expect, it } from "vitest";

import { pilihJadwalBerikutnya, type KelasKuliah } from "@/lib/services/beranda";

const kelas = (nama: string, hari: number, mulai: string, selesai: string): KelasKuliah => ({
  nama,
  ruang: null,
  hari,
  mulai,
  selesai,
});

describe("pilihJadwalBerikutnya", () => {
  it("mengembalikan null bila tidak ada jadwal", () => {
    expect(pilihJadwalBerikutnya([], 3, "10:00")).toBeNull();
  });

  it("kelas yang sudah mulai tetapi belum selesai tetap dipilih sebagai berlangsung", () => {
    const hasil = pilihJadwalBerikutnya([kelas("Basis Data", 3, "09:00", "11:00"), kelas("Jaringan", 4, "08:00", "10:00")], 3, "10:00");
    expect(hasil).toMatchObject({ nama: "Basis Data", selisih: 0, berlangsung: true });
  });

  it("kelas yang mulai tepat sekarang dianggap berlangsung", () => {
    expect(pilihJadwalBerikutnya([kelas("A", 3, "10:00", "11:00")], 3, "10:00")).toMatchObject({ selisih: 0, berlangsung: true });
  });

  it("kelas hari ini yang sudah selesai pindah ke pekan depan", () => {
    const hasil = pilihJadwalBerikutnya([kelas("Basis Data", 3, "09:00", "10:00")], 3, "10:00");
    expect(hasil).toMatchObject({ selisih: 7, berlangsung: false });
  });

  it("kelas hari ini yang belum mulai dipilih lebih dulu daripada besok", () => {
    const hasil = pilihJadwalBerikutnya([kelas("Besok", 4, "07:00", "08:00"), kelas("Nanti", 3, "13:00", "14:00")], 3, "10:00");
    expect(hasil).toMatchObject({ nama: "Nanti", selisih: 0, berlangsung: false });
  });

  it("menghitung selisih melewati akhir pekan", () => {
    const hasil = pilihJadwalBerikutnya([kelas("Senin", 1, "08:00", "09:00")], 7, "20:00");
    expect(hasil).toMatchObject({ nama: "Senin", selisih: 1 });
  });

  it("jam selesai tak terbaca dianggap sudah selesai bila sudah lewat jam mulai", () => {
    expect(pilihJadwalBerikutnya([kelas("A", 3, "09:00", "")], 3, "10:00")).toMatchObject({ selisih: 7, berlangsung: false });
  });
});
