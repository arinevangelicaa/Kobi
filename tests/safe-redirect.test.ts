import { describe, expect, it } from "vitest";

import { pathRedirectAman } from "@/lib/safe-redirect";

describe("pathRedirectAman", () => {
  it("menerima path relatif satu-origin, lengkap dengan query dan hash", () => {
    expect(pathRedirectAman("/beranda")).toBe("/beranda");
    expect(pathRedirectAman("/riwayat?tanggal=2026-01-01#atas")).toBe("/riwayat?tanggal=2026-01-01#atas");
    expect(pathRedirectAman("/")).toBe("/");
  });

  it("memakai fallback bila kosong atau bukan string", () => {
    expect(pathRedirectAman(undefined)).toBe("/beranda");
    expect(pathRedirectAman(null)).toBe("/beranda");
    expect(pathRedirectAman("")).toBe("/beranda");
    expect(pathRedirectAman(["/a", "/b"])).toBe("/beranda");
  });

  it("fallback bisa diganti", () => {
    expect(pathRedirectAman("https://evil.com", "/login")).toBe("/login");
  });

  it.each([
    "//evil.com",
    "//evil.com/beranda",
    "///evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "\\\\evil.com",
    "\\evil.com",
    "https://evil.com",
    "http://evil.com/beranda",
    "javascript:alert(1)",
    "data:text/html,<script>1</script>",
    "mailto:a@b.c",
    "evil.com",
    "beranda",
    " /beranda",
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "/\u0000/evil.com",
    "/ber\\anda",
  ])("menolak upaya open redirect %j", (masukan) => {
    expect(pathRedirectAman(masukan)).toBe("/beranda");
  });
});
