import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import HistoryMealDelete from "@/components/nutrition/history-meal-delete";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

it("awalnya hanya tombol Hapus catatan, tanpa konfirmasi atau pesan galat", () => {
  const html = renderToStaticMarkup(createElement(HistoryMealDelete, { id: "m1" }));
  expect(html).toContain("Hapus catatan");
  expect(html).not.toContain("Ya, hapus");
  expect(html).not.toContain('role="alert"');
});
