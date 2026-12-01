import Link from "next/link";
import type { BillDetail, BillSummary } from "@/lib/split-bill-client";
import { rupiah, type HistoryEntry } from "./history-data";
import { card, linkAction } from "./screen";

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta",
});

export function HistoryList({ bills }: { bills: (BillSummary | HistoryEntry)[] }) {
  if (!bills.length) return <section className={`${card} py-8 text-center`}>
    <p className="text-sm">Belum ada riwayat</p>
    <Link href="/split-bill" className={linkAction}>Buat tagihan</Link>
  </section>;
  return <ul className="space-y-2.5">
    {bills.map((bill) => {
      const online = "createdAt" in bill;
      const selfTotal = online ? bill.selfTotal : bill.share;
      const selfTax = online ? bill.selfTax : bill.tax;
      const style = "block space-y-1.5 rounded-[20px] bg-green-light p-3 text-green";
      const summary = <>
        <h2 className="text-sm/5 font-semibold [overflow-wrap:anywhere]">{bill.title}</h2>
        <div className="mt-2 flex flex-wrap justify-between gap-x-2 text-xs/4">
          {online
            ? <time className="text-[#46665a]" dateTime={bill.createdAt}>{dateFormat.format(new Date(bill.createdAt))}</time>
            : <span className="text-[#46665a]">{bill.date}</span>}
          <span>{online ? bill.participantCount : bill.people} peserta</span>
        </div>
        <dl className="flex flex-wrap items-center justify-between gap-2">
          <div><dt className="text-xs text-[#46665a]">Total tagihan</dt><dd className="text-sm font-bold">{rupiah(bill.total)}</dd></div>
          <div className="flex items-center gap-3 rounded-xl bg-bone px-2.5 py-2">
            <dt className="text-xs text-[#46665a]">Bagianmu</dt><dd className="text-sm font-bold">{rupiah(selfTotal)}</dd>
          </div>
        </dl>
        <p className="text-xs/4 text-[#46665a]">Pesananmu {rupiah(selfTotal - selfTax)} {selfTax ? `+ pajak ${rupiah(selfTax)}` : "· tanpa pajak"} = {rupiah(selfTotal)}</p>
      </>;
      return <li key={bill.id}>{online
        ? <Link href={`/riwayat/split-bill/${encodeURIComponent(bill.id)}`}
            className={`${style} transition-colors hover:bg-green-light/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green`}
            aria-label={`Lihat rincian ${bill.title}`}>{summary}</Link>
        : <div className={style}>{summary}</div>}</li>;
    })}
  </ul>;
}

export function BillDetailView({ bill }: { bill: BillDetail }) {
  return <div className="space-y-4">
    <header>
      <h2 className="text-base font-semibold [overflow-wrap:anywhere]">{bill.title}</h2>
      <time className="text-xs text-[#46665a]" dateTime={bill.createdAt}>{dateFormat.format(new Date(bill.createdAt))}</time>
    </header>
    <section className={card}>
      <h3 className="text-sm font-bold">Rincian item</h3>
      <ul className="space-y-2">
        {bill.items.map((item) => <li key={item.id} className="space-y-1 rounded-2xl bg-cream p-3 text-xs [overflow-wrap:anywhere]">
          <p className="font-semibold">{item.name}</p>
          <div className="flex flex-wrap justify-between gap-2">
            <span>{item.quantity} × {rupiah(item.unitPrice)}</span><strong>{rupiah(item.subtotal)}</strong>
          </div>
          <p className="text-xs text-[#46665a]">Ditanggung: {item.owner === "all" ? "Semua peserta (bagi rata)"
            : bill.participants.filter((p) => Array.isArray(item.owner) ? item.owner.includes(p.id) : p.id === item.owner)
              .map((p) => p.name).join(", ")}</p>
        </li>)}
      </ul>
    </section>
    <section className={card}>
      <h3 className="text-sm font-bold">Seluruh peserta</h3>
      <ul className="divide-y divide-green/20">
        {bill.participants.map((p, index) => <li key={p.id} className="flex gap-2 py-3 text-xs [overflow-wrap:anywhere]">
          <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${index === 0 ? "bg-yellow" : "bg-green-light"}`}>{p.name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{p.name}{p.id === bill.selfParticipantId && " (kamu)"}</p>
          <dl className="space-y-1 text-xs">
            <div className="flex justify-between gap-3"><dt>Pesanan</dt><dd>{rupiah(p.subtotal)}</dd></div>
            <div className="flex justify-between gap-3"><dt>Pajak</dt><dd>{rupiah(p.tax)}</dd></div>
            <div className="flex justify-between gap-3 font-bold"><dt>Total bayar</dt><dd>{rupiah(p.total)}</dd></div>
          </dl>
          </div>
        </li>)}
      </ul>
    </section>
    <section className={`${card} bg-green-light!`}>
      <h3 className="text-sm font-bold">Total tagihan</h3>
      <dl className="space-y-1 text-xs">
        <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd>{rupiah(bill.subtotal)}</dd></div>
        <div className="flex justify-between gap-3"><dt>Pajak {bill.ratePercent}%</dt><dd>{rupiah(bill.tax)}</dd></div>
        <div className="flex items-center justify-between gap-3 border-t border-green/40 pt-2 text-sm font-bold"><dt>Total akhir</dt><dd className="text-xl">{rupiah(bill.total)}</dd></div>
      </dl>
    </section>
  </div>;
}
