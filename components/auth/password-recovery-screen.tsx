import clsx from "clsx";
import Link from "next/link";

import AuthHeader from "@/components/auth/authheader";
import PasswordRecoveryForm from "@/components/auth/password-recovery-form";

export default function PasswordRecoveryScreen({
  mode,
}: {
  mode: "forgot" | "reset";
}) {
  const reset = mode === "reset";

  return (
    <main className="flex-1 bg-yellow">
      <AuthHeader />

      <section
        aria-labelledby="recovery-title"
        className={clsx("mx-auto w-full max-w-[354px] px-6 pb-4", reset ? "pt-1" : "pt-[18px]")}
      >
        <div className="text-center">
          <h2 id="recovery-title" className="text-2xl leading-9 font-bold">
            {reset ? "Atur ulang password" : "Lupa password?"}
          </h2>
          <p className="mt-2 text-xs leading-[18px]">
            {reset ? "Buat password baru supaya akun KOBI kamu tetap aman." : (
              <>
                Masukkan email yang terdaftar.
                <br />
                Kami akan mengirim tautan untuk mengatur ulang password.
              </>
            )}
          </p>
        </div>

        <PasswordRecoveryForm mode={mode} />

        <Link
          href="/login"
          className={clsx(
            "flex items-center justify-center rounded-lg text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2",
            reset ? "mt-2.5 min-h-8" : "mt-5 min-h-11",
          )}
        >
          Kembali ke login
        </Link>
      </section>
    </main>
  );
}
