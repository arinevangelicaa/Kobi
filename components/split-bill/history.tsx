"use client";

import { useState, useSyncExternalStore } from "react";
import { splitBillEndpointMissing } from "@/lib/split-bill-client";
import { historyKey, parseHistory } from "./history-data";
import HistoryError from "./history-error";
import { HistoryList } from "./history-view";
import { linkAction } from "./screen";
import { useHistoryResource } from "./use-history-resource";

function subscribeLocalHistory(listener: () => void) {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

function readLocalHistory(serialized: string | null) {
  try {
    const records: unknown = serialized === null ? null : JSON.parse(serialized);
    return Array.isArray(records) ? parseHistory(records) : null;
  } catch {
    return null;
  }
}

function LocalHistory({ userId, sebagaiArsip = false }: { userId: string; sebagaiArsip?: boolean }) {
  const serialized = useSyncExternalStore(subscribeLocalHistory, () => {
    try {
      return localStorage.getItem(historyKey(userId)) ?? "[]";
    } catch {
      return null;
    }
  }, () => "[]");
  const bills = readLocalHistory(serialized);
  if (sebagaiArsip) {
    if (!bills?.length) return null;
    return <details className="space-y-2">
      <summary className="cursor-pointer text-sm font-semibold">Riwayat lama di browser ini</summary>
      <p className="text-xs">Hanya tersedia sebagai ringkasan di browser ini.</p>
      <HistoryList bills={bills} />
    </details>;
  }
  if (!bills) return <p role="alert" className="text-sm">Riwayat di browser ini belum bisa dibaca.</p>;
  return <>
    <p className="text-xs">Riwayat hanya tersedia di browser ini.</p>
    <HistoryList bills={bills} />
  </>;
}

function HistoryPage({ userId, page, onPage, onRetry }: { userId?: string; page: number; onPage: (page: number) => void; onRetry: () => void }) {
  const state = useHistoryResource(page);
  if (state.status === "loading") return <p role="status" className="text-sm">Memuat riwayat…</p>;
  if (state.status === "error") {
    if (page === 1 && userId && splitBillEndpointMissing(state.error)) return <LocalHistory userId={userId} />;
    return <HistoryError error={state.error} onRetry={onRetry} returnTo="/riwayat?tab=split-bill" />;
  }
  return <div className="space-y-4">
    <HistoryList bills={state.data.bills} />
    {page === 1 && userId && <LocalHistory userId={userId} sebagaiArsip />}
    {(page > 1 || state.data.hasMore) && <nav aria-label="Halaman riwayat" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <button type="button" className={linkAction} disabled={page === 1} onClick={() => onPage(page - 1)}>Sebelumnya</button>
      <span>Halaman {page}</span>
      <button type="button" className={linkAction} disabled={!state.data.hasMore} onClick={() => onPage(page + 1)}>Berikutnya</button>
    </nav>}
  </div>;
}

export default function SplitBillHistory({ userId }: { userId?: string }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  return <HistoryPage key={`${userId}:${page}:${attempt}`} userId={userId} page={page} onPage={setPage} onRetry={() => setAttempt((n) => n + 1)} />;
}
