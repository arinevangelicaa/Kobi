export default function AppLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-3 pt-2">
      <p className="text-sm">Memuat…</p>
      <div aria-hidden="true" className="h-24 animate-pulse rounded-2xl bg-green-light" />
      <div aria-hidden="true" className="h-24 animate-pulse rounded-2xl bg-green-light" />
    </div>
  );
}
