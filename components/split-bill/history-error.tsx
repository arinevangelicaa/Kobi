import Link from "next/link";
import type { GalatSplitBill } from "@/lib/split-bill-client";
import { card, linkAction } from "./screen";

export default function HistoryError({ error, onRetry, returnTo }: {
  error: GalatSplitBill; onRetry: () => void; returnTo: string;
}) {
  return <section className={card}>
    <p role="alert" className="text-sm">{error.message}</p>
    {error.kode === "UNAUTHORIZED"
      ? <Link className={linkAction} href={`/login?callbackUrl=${encodeURIComponent(returnTo)}`}>Masuk kembali</Link>
      : error.kode !== "NOT_FOUND" && <button type="button" className={linkAction} onClick={onRetry}>Coba lagi</button>}
  </section>;
}
