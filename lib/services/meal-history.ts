import { prisma } from "@/lib/db";
import { keCatatanDto, type CatatanMakanDto } from "@/lib/services/meal";

export type JenisRiwayatMakan = "makan" | "analisis";
export type EntriRiwayatMakan = CatatanMakanDto & { nama_warung: string | null };

const ukuranHalaman = 12;

export function halamanRiwayat(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return 1;
  const halaman = Number(value);
  return halaman <= Math.floor(2_147_483_647 / ukuranHalaman) ? halaman : 1;
}

export async function dapatkanRiwayatMakan(userId: string, halaman: number) {
  // The PostgreSQL adapter expects timestamptz values to be returned in UTC.
  const [, catatan] = await prisma.$transaction([
    prisma.$executeRaw`SET LOCAL TIME ZONE 'UTC'`,
    prisma.mealLog.findMany({
      where: { user_id: userId },
      orderBy: [{ waktu_makan: "desc" }, { id: "desc" }],
      skip: (halaman - 1) * ukuranHalaman,
      take: ukuranHalaman + 1,
      include: {
        nutrition_estimate: true,
        vendor: { select: { nama_warung: true } },
      },
    }),
  ]);

  return {
    adaBerikutnya: catatan.length > ukuranHalaman,
    entri: catatan.slice(0, ukuranHalaman).map((baris): EntriRiwayatMakan => ({
      ...keCatatanDto(baris),
      nama_warung: baris.vendor?.nama_warung ?? null,
    })),
  };
}
