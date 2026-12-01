"use client";

import { useEffect, useState } from "react";
import { daftarTagihan, detailTagihan, GalatSplitBill, type BillDetail, type BillPage } from "@/lib/split-bill-client";

type Resource<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error"; error: GalatSplitBill };

/** Parent remounts this resource on page, account, ID or retry changes. */
export function useHistoryResource(target: number): Resource<BillPage>;
export function useHistoryResource(target: string): Resource<BillDetail>;
export function useHistoryResource(target: number | string): Resource<BillPage | BillDetail> {
  const [state, setState] = useState<Resource<BillPage | BillDetail>>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    const request = typeof target === "number" ? daftarTagihan(target, controller.signal) : detailTagihan(target, controller.signal);
    request.then((data) => {
      if (!controller.signal.aborted) setState({ status: "ready", data });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ status: "error", error: error instanceof GalatSplitBill
        ? error : new GalatSplitBill("Riwayat belum bisa dimuat. Coba lagi.", "UNKNOWN") });
    });
    return () => controller.abort();
  }, [target]);
  return state;
}
