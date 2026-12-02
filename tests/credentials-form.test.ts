import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import CredentialsForm from "@/components/auth/credentials-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it.each(["login", "signup"] as const)("formulir %s memakai POST pada HTML awal", (mode) => {
  const html = renderToStaticMarkup(createElement(CredentialsForm, { mode }));
  expect(html).toMatch(/<form\b[^>]*\bmethod="post"/i);
});
