import { redirect } from "next/navigation";

import SplitBillFlow from "@/components/split-bill/flow";
import { auth } from "@/lib/auth";

export const metadata = { title: "Split Bill | Kobi" };

export default async function SplitBillPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fsplit-bill");

  return <SplitBillFlow userId={session.user.id} />;
}
