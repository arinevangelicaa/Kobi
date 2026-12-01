import type { Metadata } from "next";
import { redirect } from "next/navigation";

import AuthHeader from "@/components/auth/authheader";
import AuthFooter from "@/components/auth/authfooter";
import CredentialsForm from "@/components/auth/credentials-form";
import { auth } from "@/lib/auth";

export const metadata: Metadata = { title: "Daftar | Kobi" };

export default async function SignupPage() {
  if ((await auth())?.user) redirect("/beranda");

  return (
    <main className="flex-1 bg-yellow">
      <AuthHeader />

      <section className="signup-form-section mx-auto max-w-sm px-6 py-8">
        <h2 className="signup-title relative -top-4 mb-2 text-center text-4xl font-bold text-green">
          Daftar
        </h2>

        <CredentialsForm mode="signup" />

        <AuthFooter mode="signup" />
      </section>
    </main>
  );
}
