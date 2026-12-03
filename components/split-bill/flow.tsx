"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { splitBill, type BillItem } from "@/lib/services/bill-split";
import { GalatSplitBill, simpanTagihan, splitBillEndpointMissing } from "@/lib/split-bill-client";
import { newId, rupiah, saveLocalHistory } from "./history-data";
import { card, field, linkAction, Note, SplitScreen } from "./screen";
import SourcePicker from "./source-picker";
import Button from "@/components/ui/button";

type Step = "source" | "upload" | "review" | "manual" | "people" | "result";
type Item = BillItem & { id: string; name: string };
/** Kolom angka boleh kosong saat diketik; kosong dihitung 0. */
const numberFromField = (value: string) => value === "" ? "" : Number(value);
const blankItem: Item = { id: "initial", name: "", quantity: 1, price: "", owner: "all" };
const exampleItems: Item[] = [
  { id: "nasi", name: "Nasi ayam geprek", quantity: 2, price: 18000, owner: "all" },
  { id: "teh", name: "Es teh manis", quantity: 3, price: 4000, owner: "all" },
  { id: "sate", name: "Sate ayam", quantity: 1, price: 12000, owner: "all" },
];

type Draft = {
  step: Step;
  source: "struk" | "manual";
  selectedSource: "struk" | "manual";
  photoMode: "camera" | "gallery";
  photoUrl: string;
  items: Item[];
  people: { id: string; name: string }[];
  title: string;
  rate: number | "";
  feedback: string;
  ringkasanDibagikan: boolean;
  saveKey: string;
  savedBillId: string;
  savedLocally: boolean;
  saving: boolean;
  saveError: string;
};

const emptyDraft: Draft = {
  step: "source", source: "manual", selectedSource: "manual", photoMode: "gallery", photoUrl: "",
  items: [blankItem], people: [{ id: "you", name: "Kamu" }],
  title: "", rate: 10, feedback: "", ringkasanDibagikan: false,
  saveKey: "", savedBillId: "", savedLocally: false, saving: false, saveError: "",
};
const drafts = new Map<string, Draft>();
const draftListeners = new Set<() => void>();

function subscribeToDraft(listener: () => void) {
  draftListeners.add(listener);
  return () => { draftListeners.delete(listener); };
}

function BillTotal({ subtotal, tax, rate }: { subtotal: number; tax: number; rate: number }) {
  return <dl className="space-y-1 text-xs">
    <div className="flex justify-between gap-2"><dt>Subtotal pesanan</dt><dd>{rupiah(subtotal)}</dd></div>
    <div className="flex justify-between gap-2"><dt>Pajak {rate}%</dt><dd>{rupiah(tax)}</dd></div>
    <div className="flex justify-between gap-2 border-t border-green/30 pt-1 text-sm font-bold">
      <dt>Total tagihan</dt><dd>{rupiah(subtotal + tax)}</dd>
    </div>
  </dl>;
}

export default function SplitBillFlow({ userId }: { userId?: string }) {
  const draftKey = userId ?? "";
  const readDraft = () => drafts.get(draftKey) ?? emptyDraft;
  const draft = useSyncExternalStore(subscribeToDraft, readDraft, () => emptyDraft);
  const { step, source, photoMode, photoUrl, items, people, title, rate, feedback, ringkasanDibagikan, savedBillId, savedLocally, saving, saveError } = draft;

  function updateDraft(changes: Partial<Draft>) {
    const previous = readDraft();
    const edited = ["items", "people", "title", "rate"].some((key) => key in changes);
    const next = { ...previous, ...changes, ...(edited ? {
      saveKey: "", savedBillId: "", savedLocally: false, saveError: "", ringkasanDibagikan: false,
      feedback: previous.savedBillId ? "Perubahan ini akan disimpan sebagai tagihan baru." : "",
    } : {}) };
    if (previous.photoUrl && previous.photoUrl !== next.photoUrl) URL.revokeObjectURL(previous.photoUrl);
    drafts.set(draftKey, next);
    draftListeners.forEach((listener) => listener());
  }

  function setStep(step: Step) {
    updateDraft({ step });
  }

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const { subtotal, tax, shares } = splitBill({ items, people, ratePercent: Number(rate) });

  function editItem(id: string, changes: Partial<Item>) {
    updateDraft({ items: readDraft().items.map((item) => item.id === id ? { ...item, ...changes } : item) });
  }

  function openResult() {
    updateDraft({ step: "result" });
  }

  async function saveBill() {
    const current = readDraft();
    if (current.saving || current.savedBillId) return;
    if (!userId) {
      updateDraft({ saveError: "Masuk kembali untuk menyimpan tagihan." });
      return;
    }
    const key = current.saveKey || newId();
    updateDraft({ saveKey: key, saving: true, saveError: "" });
    try {
      const billTitle = current.title.trim() || "Split Bill";
      const bill = await simpanTagihan({
        title: billTitle, selfParticipantId: "you",
        ratePercent: Number(current.rate), participants: current.people,
        items: current.items.map((item) => ({
          id: item.id, name: item.name, quantity: Number(item.quantity),
          unitPrice: Number(item.price), owner: item.owner,
        })),
      }, key).catch((error: unknown) => {
        if (!splitBillEndpointMissing(error)) throw error;
        const result = splitBill({ items: current.items, people: current.people, ratePercent: Number(current.rate) });
        const self = result.shares[0];
        saveLocalHistory(localStorage, userId, {
          id: key, title: billTitle,
          date: new Intl.DateTimeFormat("id-ID", {
            dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta",
          }).format(new Date()),
          people: current.people.length, total: result.total, share: self.total, tax: self.tax,
        });
        return null;
      });
      updateDraft({ savedBillId: bill?.id ?? key, savedLocally: !bill, saving: false });
    } catch (error) {
      updateDraft({ saving: false, saveError: error instanceof GalatSplitBill
        ? error.message : "Tagihan belum bisa disimpan. Coba lagi." });
    }
  }

  async function shareBill() {
    const text = [title.trim() || "Split Bill", ...shares.map((person) => `${person.name}: ${rupiah(person.total)}`)].join("\n");
    updateDraft({ feedback: "" });
    const pending = readDraft();
    const masihTagihanYangSama = () => {
      const current = readDraft();
      return current.step === "result" && current.items === pending.items
        && current.people === pending.people && current.title === pending.title
        && current.rate === pending.rate;
    };
    const nativeShare = Boolean(navigator.share);
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
      }
    } catch (error) {
      if (masihTagihanYangSama() && !(error instanceof DOMException && error.name === "AbortError")) {
        updateDraft({ feedback: "Ringkasan tagihan belum bisa dibagikan." });
      }
      return;
    }

    if (masihTagihanYangSama()) {
      updateDraft({
        ringkasanDibagikan: true,
        feedback: nativeShare ? "Menu berbagi selesai." : "Ringkasan disalin. Tempel dan kirim ke kontak tujuan.",
      });
      await saveBill();
    }
  }

  if (step === "source") {
    return <SourcePicker source={draft.selectedSource} feedback={feedback} onSelect={(selectedSource) => updateDraft({ selectedSource })}
      onContinue={(selected) => {
      updateDraft({
        source: selected, feedback: "", step: selected === "struk" ? "upload" : "manual",
        ...(selected !== source ? { items: [blankItem], photoUrl: "" } : {}),
      });
    }} />;
  }

  if (step === "upload") {
    return <SplitScreen title="Unggah Struk" description="Pilih foto langsung atau dari galeri untuk menyiapkan struk."
      action="Tinjau hasil contoh" disabled={!photoUrl} onBack={() => setStep("source")}
      onSubmit={() => {
        updateDraft({ items: items.some((item) => item.name) ? items : exampleItems, step: "review" });
      }}>
      <section className={`${card} bg-green-light!`}>
        <h2 className="font-semibold">Pilih sumber foto</h2>
        <div className="grid grid-cols-2 gap-3">
          {([{ mode: "camera", label: "Foto langsung", detail: "Ambil foto struk saat ini." },
            { mode: "gallery", label: "Dari galeri", detail: "Pilih foto struk yang sudah tersimpan." }] as const).map(({ mode, label, detail }) =>
            <label key={mode} className={`relative cursor-pointer rounded-[20px] p-3 ${photoMode === mode ? "bg-green text-bone" : "bg-cream"} focus-within:outline-2`}>
              <span className="block text-sm font-semibold">{label}</span>
              <span className="mt-1 block text-xs/4">{detail}</span>
              <input type="file" accept="image/*" capture={mode === "camera" ? "environment" : undefined}
                aria-label={label} className="sr-only" onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  updateDraft({ photoMode: mode, photoUrl: URL.createObjectURL(file) });
                }} />
            </label>)}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold">Preview struk</h2>
        {photoUrl
          // A local blob URL is created from the selected file.
          // eslint-disable-next-line @next/next/no-img-element
          ? <img alt="Foto struk yang dipilih" src={photoUrl} className="max-h-56 w-full rounded-2xl bg-cream object-contain" />
          : <p className="rounded-2xl bg-cream p-3 text-xs">Pilih foto untuk melihat preview.</p>}
      </section>
      <Note>OCR belum terhubung. Langkah berikutnya menampilkan item contoh yang bisa kamu ubah sesuai struk.</Note>
    </SplitScreen>;
  }

  if (step === "manual" || step === "review") {
    const review = step === "review";
    return <SplitScreen title={review ? "Tinjau Hasil" : "Catat Manual"}
      description={review ? "Sesuaikan item dan total dengan strukmu." : "Tulis item, harga, dan jumlah pesanan secara manual."}
      action="Tambah peserta" onBack={() => setStep(review ? "upload" : "source")} onSubmit={() => setStep("people")}
      disabled={!items.length || subtotal === 0 || items.some((item) => !item.name.trim() || item.price === "" || Number(item.quantity) < 1)}>
      <section className={`${card} ${review ? "bg-green-light!" : ""}`}>
        <h2 className="text-sm font-bold">{review ? "Hasil ekstraksi contoh" : "Item pesanan"}</h2>
        <label htmlFor="split-bill-title" className="block text-xs">Nama tagihan
          <input id="split-bill-title" name="title" className={field} value={title} maxLength={80} onChange={(event) => updateDraft({ title: event.target.value })} placeholder="Nama warung atau acara" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {items.map((item, index) => <fieldset key={item.id} aria-label={`Item ${index + 1}`} className="min-w-0 space-y-1.5 rounded-2xl bg-cream p-2">
            <label htmlFor={`split-bill-item-name-${index}`} className="block text-xs">Nama item
              <input id={`split-bill-item-name-${index}`} name={`item_name_${index}`} required className={field} value={item.name} maxLength={80} onChange={(event) => editItem(item.id, { name: event.target.value })} />
            </label>
            <label htmlFor={`split-bill-item-qty-${index}`} className="block text-xs">Jumlah
              <input id={`split-bill-item-qty-${index}`} name={`item_qty_${index}`} required type="number" min="1" max="999" className={field} value={item.quantity} onChange={(event) => editItem(item.id, { quantity: numberFromField(event.target.value) })} />
            </label>
            <label htmlFor={`split-bill-item-price-${index}`} className="block text-xs">Harga satuan (Rp)
              <input id={`split-bill-item-price-${index}`} name={`item_price_${index}`} required type="number" min="0" max="100000000" className={field} value={item.price}
                onChange={(event) => editItem(item.id, { price: numberFromField(event.target.value) })} />
            </label>
            <button type="button" className={`${linkAction} font-normal!`} aria-label={`Hapus item ${index + 1}`}
              onClick={() => updateDraft({ items: items.filter((entry) => entry.id !== item.id) })}>Hapus item</button>
          </fieldset>)}
        </div>
        <button type="button" className={linkAction} onClick={() => updateDraft({ items: [...items, { ...blankItem, id: newId() }] })}>Tambah item</button>
        <label htmlFor="split-bill-tax-rate" className="block text-xs">Pajak (%)
          <input id="split-bill-tax-rate" name="tax_rate" type="number" min="0" max="100" className={field} value={rate} onChange={(event) => updateDraft({ rate: numberFromField(event.target.value) })} />
        </label>
        <BillTotal subtotal={subtotal} tax={tax} rate={Number(rate) || 0} />
      </section>
      <Note>Setelah item dan harga sesuai, tambahkan peserta dan tentukan siapa yang menanggung setiap pesanan.</Note>
    </SplitScreen>;
  }

  if (step === "people") {
    const belumDibagi = items.some(({ owner }) => Array.isArray(owner) && owner.length === 0);
    return <SplitScreen title="Tambah Peserta" description="Tambah anggota dan tentukan pesanan masing-masing."
      action="Lihat hasil akhir" onBack={() => setStep(source === "struk" ? "review" : "manual")}
      onSubmit={openResult} disabled={belumDibagi || people.some((person) => !person.name.trim())}>
      <section className={card}>
        <h2 className="text-sm font-bold">Peserta</h2>
        {people.map((person, index) => <label key={person.id} htmlFor={`split-bill-person-${index}`} className="block text-xs">
          {index === 0 ? "Namamu" : `Nama peserta ${index + 1}`}
          <input id={`split-bill-person-${index}`} name={`person_${index}`} required className={field} maxLength={60} value={person.name} onChange={(event) => {
            const name = event.target.value;
            updateDraft({ people: people.map((entry) => entry.id === person.id ? { ...entry, name } : entry) });
          }} />
        </label>)}
        <button type="button" className={linkAction} onClick={() => updateDraft({ people: [...people, { id: newId(), name: "" }] })}>Tambah peserta</button>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold">Pembagian pesanan</h2>
        {items.map((item) => {
          const pilihan = Array.isArray(item.owner) ? item.owner : null;
          const label = `${item.name} · ${item.quantity} × ${rupiah(Number(item.price))}`;
          return <fieldset key={item.id} className="space-y-1 text-xs">
            <legend className="font-medium">{label}</legend>
            <select aria-label={`Pembagian ${label}`} className={field} value={typeof item.owner === "string" ? item.owner : "subset"}
              onChange={(event) => editItem(item.id, { owner: event.target.value === "subset" ? [] : event.target.value })}>
              <option value="all">Semua peserta (bagi rata)</option>
              {people.map((person, index) => <option key={person.id} value={person.id}>{person.name.trim() || `Peserta ${index + 1}`}</option>)}
              <option value="subset">Pilih peserta yang patungan</option>
            </select>
            {pilihan && <>
              {people.map((person, index) => <label key={person.id} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-4 accent-green" checked={pilihan.includes(person.id)}
                  onChange={(event) => editItem(item.id, { owner: event.target.checked
                    ? [...pilihan, person.id] : pilihan.filter((id) => id !== person.id) })} />
                {person.name.trim() || `Peserta ${index + 1}`}
              </label>)}
              {!pilihan.length && <p>Pilih minimal satu peserta untuk pesanan ini.</p>}
            </>}
          </fieldset>;
        })}
      </section>
      <Note>Pilih siapa yang membayar tiap pesanan. Untuk pesanan bersama, biayanya dibagi rata di antara peserta yang dipilih. Pajak mengikuti bagian masing-masing.</Note>
    </SplitScreen>;
  }

  return <SplitScreen title="Hasil Akhir" description="Lihat total tagihan tiap peserta setelah pembagian selesai."
    action={saving ? "Menyimpan…" : savedLocally ? "Tersimpan di browser ini" : savedBillId ? "Tagihan tersimpan" : "Simpan riwayat tagihan"}
    disabled={saving || Boolean(savedBillId)}
    onBack={saving ? undefined : () => setStep("people")} onSubmit={() => void saveBill()}
    secondaryAction={<>
      <Button type="button" variant="outline" className="rounded-2xl! border-green/40! text-sm font-semibold" onClick={() => void shareBill()}>Bagikan tagihan</Button>
      {(ringkasanDibagikan || savedBillId) && <button type="button" className={`mx-auto flex justify-center px-3 ${linkAction}`}
        disabled={saving} onClick={() => updateDraft({ ...emptyDraft })}>Kembali ke awal</button>}
    </>}>
    <section className={`${card} bg-green-light!`}>
      <h2 className="text-sm font-bold">Rincian tagihan</h2>
      <BillTotal subtotal={subtotal} tax={tax} rate={Number(rate) || 0} />
    </section>
    <section className={card}>
      <h2 className="text-sm font-bold">Bagian peserta</h2>
      <ul className="space-y-2">
        {shares.map((person, index) => <li key={person.id} className="flex items-center gap-2">
          <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${index === 0 ? "bg-yellow" : "bg-green-light"}`}>
            {person.name.trim().slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold [overflow-wrap:anywhere]">{person.name}{index === 0 && person.name !== "Kamu" ? " (kamu)" : ""}</p>
            <p className="text-xs text-[#46665a]">{rupiah(person.amount)} + pajak {rupiah(person.tax)}</p>
          </div>
          <strong className="text-xs">{rupiah(person.total)}</strong>
        </li>)}
      </ul>
    </section>
    <Note>Total tagihan tiap peserta mencakup pesanan dan pembagian pajak proporsional.</Note>
    {feedback && <p role="status" className="text-xs">{feedback}</p>}
    {saveError && <p role="alert" className="text-sm">{saveError}</p>}
    {savedBillId && <section className={card}>
      <p role="status" className="text-sm">{savedLocally ? "Ringkasan tersimpan di browser ini." : "Tagihan tersimpan."}</p>
      {!savedLocally && <Link href={`/riwayat/split-bill/${encodeURIComponent(savedBillId)}`} className={linkAction}>Lihat rincian</Link>}
    </section>}
  </SplitScreen>;
}
