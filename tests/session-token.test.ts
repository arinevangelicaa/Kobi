import { describe, expect, it, vi } from "vitest";

import { segarkanNamaToken } from "@/lib/services/session-token";

vi.mock("@/lib/db", () => ({ prisma: {} }));

function buatDb(hasil: unknown) {
  const findUnique = vi.fn(async () => {
    if (hasil instanceof Error) throw hasil;
    return hasil;
  });
  return { db: { user: { findUnique } } as never, findUnique };
}

describe("segarkanNamaToken", () => {
  it("mengganti name token dengan nama terbaru dari basis data", async () => {
    const { db, findUnique } = buatDb({ nama: "Nama Baru" });
    const token = await segarkanNamaToken({ id: "u1", name: "Nama Lama" }, db);
    expect(token.name).toBe("Nama Baru");
    expect(findUnique).toHaveBeenCalledWith({ where: { id: "u1" }, select: { nama: true } });
  });

  it("tanpa id di token tidak membaca basis data", async () => {
    const { db, findUnique } = buatDb({ nama: "X" });
    const token = await segarkanNamaToken({ name: "Lama" }, db);
    expect(token.name).toBe("Lama");
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("pengguna sudah tidak ada: token tidak diubah", async () => {
    const { db } = buatDb(null);
    expect((await segarkanNamaToken({ id: "u1", name: "Lama" }, db)).name).toBe("Lama");
  });

  it("basis data gagal: token tidak diubah dan tidak melempar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = buatDb(new Error("db mati"));
    expect((await segarkanNamaToken({ id: "u1", name: "Lama" }, db)).name).toBe("Lama");
  });
});
