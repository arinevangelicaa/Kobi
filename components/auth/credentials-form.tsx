"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

import Button from "@/components/ui/button";
import { pathRedirectAman } from "@/lib/safe-redirect";

export default function CredentialsForm({
  mode,
  callbackUrl,
  children,
}: {
  mode: "login" | "signup";
  /** Tujuan setelah login; disaring ulang di sini sebelum dipakai. */
  callbackUrl?: string;
  children: ReactNode;
}) {
  const daftar = mode === "signup";
  const router = useRouter();
  const [pesan, setPesan] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Sengaja onSubmit + preventDefault, bukan `<form action>`: React 19
  // mengosongkan field setelah action selesai, sehingga input hilang saat
  // password salah atau email sudah terdaftar.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");

    // Setelah sukses tombol tetap nonaktif sampai halaman berpindah.
    let berpindah = false;
    setPending(true);
    setPesan(null);

    try {
      if (daftar) {
        const hasil = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, nama: data.get("nama") }),
        });

        if (!hasil.ok) {
          const isi = await hasil.json().catch(() => null);
          setPesan(isi?.error?.message ?? "Pendaftaran gagal. Coba lagi.");
          return;
        }

        berpindah = true;
        router.replace("/login?daftar=berhasil");
        return;
      }

      const hasil = await signIn("credentials", { email, password, redirect: false });
      if (hasil?.error === "CredentialsSignin") {
        setPesan("Email atau password salah.");
        return;
      }
      if (!hasil?.ok || hasil.error) {
        setPesan("Login gagal. Coba lagi.");
        return;
      }

      berpindah = true;
      router.replace(pathRedirectAman(callbackUrl));
    } catch {
      setPesan("Layanan autentikasi tidak bisa dihubungi. Coba lagi.");
    } finally {
      if (!berpindah) setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {children}
      {pesan && <p role="alert" className="text-sm font-medium">{pesan}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Memproses…" : daftar ? "Sign Up" : "Login"}
      </Button>
    </form>
  );
}
