import { redirect } from "next/navigation";

import RecommendationScreen from "@/components/recommendation/recommendation-screen";
import { auth } from "@/lib/auth";

export const metadata = { title: "Rekomendasi | Kobi" };

export default async function RekomendasiPage() {
  const sesi = await auth();
  if (!sesi?.user?.id) redirect("/login?callbackUrl=%2Frekomendasi");

  return <RecommendationScreen />;
}
