import { redirect } from "next/navigation";

import RecommendationScreen from "@/components/recommendation/recommendation-screen";
import { auth } from "@/lib/auth";
import { dapatkanJadwal } from "@/lib/services/profile";

export const metadata = { title: "Rekomendasi | Kobi" };

export default async function RekomendasiPage() {
  const sesi = await auth();
  if (!sesi?.user?.id) redirect("/login?callbackUrl=%2Frekomendasi");

  const jadwal = await dapatkanJadwal(sesi.user.id).catch(() => null);
  return <RecommendationScreen punyaJadwal={jadwal !== null ? jadwal.length > 0 : null} />;
}
