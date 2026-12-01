"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AppError({ error, reset }: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Halaman gagal ditampilkan", error);
  }, [error]);

  return (
    <div role="alert" className="mt-8 space-y-3 rounded-[20px] bg-green-light p-4 text-sm">
      <h1 className="text-xl font-semibold text-orange">Terjadi kendala</h1>
      <p>Halaman ini belum bisa ditampilkan. Data kamu aman. Coba lagi sebentar lagi.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="min-h-10 cursor-pointer rounded-xl bg-green px-4 font-semibold text-bone focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Coba lagi
        </button>
        <Link href="/beranda" className="rounded font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2">
          Ke Beranda
        </Link>
      </div>
    </div>
  );
}
