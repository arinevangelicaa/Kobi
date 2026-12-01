import Link from "next/link";
import { redirect } from "next/navigation";
import SplitBillDetail from "@/components/split-bill/history-detail";
import { linkAction } from "@/components/split-bill/screen";
import { auth } from "@/lib/auth";

export const metadata = { title: "Rincian Split Bill | Kobi" };

export default async function SplitBillDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, session] = await Promise.all([params, auth()]);
  if (!session?.user?.id) redirect(`/login?callbackUrl=${encodeURIComponent(`/riwayat/split-bill/${encodeURIComponent(id)}`)}`);
  return <div className="space-y-4">
    <Link className={linkAction} href="/riwayat?tab=split-bill">Kembali ke riwayat</Link>
    <h1 className="text-[28px]/[42px] font-bold text-orange">Rincian Split Bill</h1>
    <SplitBillDetail billId={id} />
  </div>;
}
