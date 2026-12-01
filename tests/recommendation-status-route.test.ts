import { beforeEach, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/recommendations/[id]/route";

const { auth, updateMany } = vi.hoisted(() => ({ auth: vi.fn(), updateMany: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/db", () => ({ prisma: { recommendation: { updateMany } } }));

const id = "3f2b8c1e-9d4a-4e6b-8a1c-2d5f7e9b0a13";
function patch(body: unknown, recommendationId = id) {
  return PATCH(new Request(`http://localhost/api/recommendations/${recommendationId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  }), { params: Promise.resolve({ id: recommendationId }) });
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.mockResolvedValue({ user: { id: "akun-sesi" } });
  updateMany.mockResolvedValue({ count: 1 });
});

it.each(["diterima", "diabaikan"])("mengubah status menjadi %s hanya untuk pemilik", async (status) => {
  const response = await patch({ status });
  expect(response.status).toBe(204);
  expect(updateMany).toHaveBeenCalledWith({ where: { id, user_id: "akun-sesi" }, data: { status } });
});

it("menolak perubahan tanpa login", async () => {
  auth.mockResolvedValue(null);
  expect((await patch({ status: "diterima" })).status).toBe(401);
  expect(updateMany).not.toHaveBeenCalled();
});

it.each([{ status: "ditampilkan" }, { status: "diterima", user_id: "akun-lain" }])(
  "menolak input di luar kontrak: %j", async (body) => {
    expect((await patch(body)).status).toBe(400);
    expect(updateMany).not.toHaveBeenCalled();
  },
);

it("mengembalikan 404 untuk data tidak ditemukan atau milik akun lain", async () => {
  updateMany.mockResolvedValue({ count: 0 });
  expect((await patch({ status: "diterima" })).status).toBe(404);
});

it("menolak ID yang tidak valid sebelum mengakses database", async () => {
  expect((await patch({ status: "diterima" }, "invalid")).status).toBe(404);
  expect(updateMany).not.toHaveBeenCalled();
});
