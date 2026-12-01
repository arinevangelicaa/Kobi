import type { PrismaClient } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";

type DbSesi = Pick<PrismaClient, "user">;

/**
 * Menyegarkan `name` di JWT dari basis data setelah `unstable_update`.
 *
 * Nama dibaca ulang dari `users.nama`, bukan dari payload update, karena
 * `POST /api/auth/session` menerima data sembarang dari klien. Bila pengguna
 * sudah tidak ada atau pembacaan gagal, token dibiarkan apa adanya.
 */
export async function segarkanNamaToken<T extends { id?: unknown; name?: string | null }>(
  token: T,
  db: DbSesi = prisma,
): Promise<T> {
  if (typeof token.id !== "string") return token;
  try {
    const pengguna = await db.user.findUnique({ where: { id: token.id }, select: { nama: true } });
    if (pengguna) token.name = pengguna.nama;
  } catch (error) {
    console.error("Gagal menyegarkan nama di sesi", error);
  }
  return token;
}
