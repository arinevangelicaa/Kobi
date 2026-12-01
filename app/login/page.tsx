import type { Metadata } from "next";
import { redirect } from "next/navigation";

import AuthHeader from "@/components/auth/authheader";
import AuthFooter from "@/components/auth/authfooter";
import CredentialsForm from "@/components/auth/credentials-form";
import { auth } from "@/lib/auth";
import { pathRedirectAman } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Masuk | Kobi" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[]; daftar?: string | string[] }>;
}) {
  const { callbackUrl, daftar } = await searchParams;

  if ((await auth())?.user) redirect(pathRedirectAman(callbackUrl));

  return (
    <main className="flex-1 bg-yellow">
      <AuthHeader />

      <section className="mx-auto max-w-sm px-6 py-8">
        <h2 className="relative -top-4 mb-2 text-center text-4xl font-bold text-green">
          Masuk
        </h2>

        {daftar === "berhasil" && (
          <p
            role="status"
            className="mb-3 rounded-xl bg-cream px-3 py-2 text-sm font-medium text-green"
          >
            Akun berhasil dibuat. Silakan masuk dengan email dan password tadi.
          </p>
        )}

        <CredentialsForm mode="login" callbackUrl={pathRedirectAman(callbackUrl)} />

        <AuthFooter mode="login" />
      </section>
    </main>
  );
}
