import { redirect } from "next/navigation";

import AuthHeader from "@/components/auth/authheader";
import AuthFooter from "@/components/auth/authfooter";
import CredentialsForm from "@/components/auth/credentials-form";

import Input from "@/components/ui/input";
import { auth } from "@/lib/auth";
import { pathRedirectAman } from "@/lib/safe-redirect";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[]; daftar?: string | string[] }>;
}) {
  if ((await auth())?.user) redirect("/beranda");

  const { callbackUrl, daftar } = await searchParams;

  return (
    <main className="flex-1 bg-yellow">
      <AuthHeader />

      <section className="mx-auto max-w-sm px-6 py-8">
        <h2 className="relative -top-4 mb-2 text-center text-4xl font-bold text-green">
          Login
        </h2>

        {daftar === "berhasil" && (
          <p
            role="status"
            className="mb-3 rounded-xl bg-cream px-3 py-2 text-sm font-medium text-green"
          >
            Akun berhasil dibuat. Silakan login dengan email dan password tadi.
          </p>
        )}

        <CredentialsForm mode="login" callbackUrl={pathRedirectAman(callbackUrl)}>
          <Input
            type="email"
            name="email"
            aria-label="Email"
            placeholder="Email"
            autoComplete="username"
            required
          />

          <Input
            type="password"
            name="password"
            aria-label="Password"
            placeholder="Password"
            autoComplete="current-password"
            required
          />
        </CredentialsForm>

        <AuthFooter mode="login" />
      </section>
    </main>
  );
}
