import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import BerandaCheckin from "@/components/nutrition/beranda-checkin";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it("menampilkan tiga pilihan ringkas dengan nilai yang diterima API", () => {
  const html = renderToStaticMarkup(createElement(BerandaCheckin, {
    data: { id: "makan-uji", jam: "12.00", sudahLengkap: false },
  }));

  for (const nama of ["energi", "fokus"]) {
    const pilihan = [...html.matchAll(new RegExp(`name="${nama}" value="([0-9])"`, "g"))];
    expect(pilihan.map((cocok) => cocok[1])).toEqual(["1", "3", "5"]);
  }
  expect(html).toContain("Tampilkan skala lengkap");
  expect(html).toContain("Catatan (opsional)");
});
