"use client";

import { useState } from "react";
import HistoryError from "./history-error";
import { BillDetailView } from "./history-view";
import { rupiah } from "./history-data";
import { useHistoryResource } from "./use-history-resource";
import Button from "@/components/ui/button";

function DetailContent({ billId, onRetry }: { billId: string; onRetry: () => void }) {
  const state = useHistoryResource(billId);
  const [feedback, setFeedback] = useState("");
  const [sharing, setSharing] = useState(false);
  if (state.status === "loading") return <p role="status" className="text-sm">Memuat rincian tagihan…</p>;
  if (state.status === "error") return <HistoryError error={state.error} onRetry={onRetry} returnTo={`/riwayat/split-bill/${encodeURIComponent(billId)}`} />;
  const bill = state.data;
  async function share() {
    setSharing(true);
    setFeedback("");
    const text = [bill.title, ...bill.participants.map((p) => `${p.name}: ${rupiah(p.total)}`), `Total: ${rupiah(bill.total)}`].join("\n");
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setFeedback("Ringkasan disalin. Tempel dan kirim ke kontak tujuan.");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setFeedback("Ringkasan belum bisa dibagikan. Coba lagi.");
    } finally { setSharing(false); }
  }
  return <div className="space-y-4">
    <BillDetailView bill={bill} />
    <Button type="button" className="rounded-2xl! text-sm font-semibold" disabled={sharing} onClick={() => void share()}>{sharing ? "Membuka menu berbagi…" : "Bagikan tagihan"}</Button>
    {feedback && <p role="status" className="text-sm">{feedback}</p>}
  </div>;
}

export default function SplitBillDetail({ billId }: { billId: string }) {
  const [attempt, setAttempt] = useState(0);
  return <DetailContent key={`${billId}:${attempt}`} billId={billId} onRetry={() => setAttempt((n) => n + 1)} />;
}
