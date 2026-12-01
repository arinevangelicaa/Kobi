import type { Metadata } from "next";

import PasswordRecoveryScreen from "@/components/auth/password-recovery-screen";

export const metadata: Metadata = { title: "Atur ulang password | Kobi" };

export default function ResetPasswordPage() {
  return <PasswordRecoveryScreen mode="reset" />;
}
