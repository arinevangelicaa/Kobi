"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

import PasswordField from "@/components/auth/password-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { pathRedirectAman } from "@/lib/safe-redirect";

type Bidang = "nama" | "email" | "password";

const ID_GALAT = "auth-galat";

export default function CredentialsForm({
  mode,
  callbackUrl,
}: {
  mode: "login" | "signup";
  /** Tujuan setelah login; disaring ulang di sini sebelum dipakai. */
  callbackUrl?: string;
}) {
  const daftar = mode === "signup";
  const router = useRouter();
  const [pesan, setPesan] = useState<string | null>(null);
  const [bidangGalat, setBidangGalat] = useState<Bidang[]>([]);
  const [pending, setPending] = useState(false);

  const atributGalat = (bidang: Bidang) =>
    bidangGalat.includes(bidang)
      ? { "aria-invalid": true as const, "aria-describedby": ID_GALAT }
      : {};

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
    setBidangGalat([]);

    function gagal(teks: string, bidang: Bidang[] = []) {
      setPesan(teks);
      setBidangGalat(bidang);
    }

    try {
      if (daftar) {
        const hasil = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, nama: data.get("nama") }),
        });

        if (!hasil.ok) {
          const isi = await hasil.json().catch(() => null);
          gagal(
            isi?.error?.message ?? "Pendaftaran gagal. Coba lagi.",
            isi?.error?.code === "EMAIL_TAKEN" ? ["email"] : [],
          );
          return;
        }

        berpindah = true;
        router.replace("/login?daftar=berhasil");
        return;
      }

      const hasil = await signIn("credentials", { email, password, redirect: false });
      if (hasil?.error === "CredentialsSignin") {
        gagal("Email atau password salah.", ["email", "password"]);
        return;
      }
      if (!hasil?.ok || hasil.error) {
        gagal("Login gagal. Coba lagi.");
        return;
      }

      berpindah = true;
      router.replace(pathRedirectAman(callbackUrl));
    } catch {
      gagal("Layanan autentikasi tidak bisa dihubungi. Coba lagi.");
    } finally {
      if (!berpindah) setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-3">
      {daftar && (
        <div>
          <label htmlFor="auth-nama" className="mb-1 block text-sm font-semibold text-green">
            Nama
          </label>
          <Input
            id="auth-nama"
            name="nama"
            placeholder="Nama lengkap"
            autoComplete="name"
            maxLength={100}
            required
            {...atributGalat("nama")}
          />
        </div>
      )}

      <div>
        <label htmlFor="auth-email" className="mb-1 block text-sm font-semibold text-green">
          Email
        </label>
        <Input
          id="auth-email"
          type="email"
          name="email"
          placeholder="nama@email.com"
          autoComplete={daftar ? "email" : "username"}
          required
          {...atributGalat("email")}
        />
      </div>

      <PasswordField
        id="auth-password"
        name="password"
        label="Password"
        placeholder={daftar ? "Minimal 8 karakter" : "Password"}
        autoComplete={daftar ? "new-password" : "current-password"}
        minLength={daftar ? 8 : undefined}
        required
        {...atributGalat("password")}
      />

      {pesan && (
        <p id={ID_GALAT} role="alert" className="text-sm font-medium">
          {pesan}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Memproses…" : daftar ? "Daftar" : "Masuk"}
      </Button>
    </form>
  );
}
