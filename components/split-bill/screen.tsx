import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import Button from "@/components/ui/button";

export function SplitScreen({ title, description, action, children, onSubmit, onBack, disabled, secondaryAction }: {
  title: string;
  description: string;
  action: string;
  children: ReactNode;
  onSubmit: (data: FormData) => void;
  onBack?: () => void;
  disabled?: boolean;
  secondaryAction?: ReactNode;
}) {
  return (
    <form className="flex min-h-[calc(100dvh-112px-env(safe-area-inset-bottom))] flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget));
      }}>
      <header>
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Kembali" className={`-ml-2 size-11 justify-center ${linkAction}`}>
            <ArrowLeft aria-hidden="true" size={22} />
          </button>
        )}
        <h1 className="text-[28px]/[42px] font-bold text-orange">{title}</h1>
        <p className="mt-1 text-xs/4">{description}</p>
      </header>
      {children}
      <div className="mt-auto space-y-2">
        <Button type="submit" disabled={disabled}
          className="rounded-2xl! text-sm font-semibold text-bone! disabled:opacity-50">
          {action}
        </Button>
        {secondaryAction}
      </div>
    </form>
  );
}

/** Tautan/tombol teks: area sentuh minimal 44px dan cincin fokus yang terlihat. */
export const linkAction = "inline-flex min-h-11 items-center rounded-md text-xs font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green focus-visible:ring-offset-2 focus-visible:ring-offset-bone";
export const card = "space-y-2 rounded-3xl bg-white p-3 ring-1 ring-green/50 ring-inset";
// 16px di mobile supaya iOS Safari tidak memperbesar halaman saat kolom difokuskan.
export const field = "min-h-11 w-full min-w-0 rounded-xl border border-green/40 bg-bone px-2 py-2 text-base text-green outline-none focus:border-green focus:ring-2 focus:ring-green/20 sm:text-sm";

export function Note({ children }: { children: ReactNode }) {
  return <aside className={`${card} bg-cream!`}>
    <h2 className="text-sm font-bold">Catatan</h2>
    <p className="text-xs/4 text-[#46665a]">{children}</p>
  </aside>;
}
