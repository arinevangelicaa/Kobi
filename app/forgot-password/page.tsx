import type { Metadata } from "next";

import PasswordRecoveryScreen from "@/components/auth/password-recovery-screen";

export const metadata: Metadata = { title: "Lupa password | Kobi" };

export default function ForgotPasswordPage() {
  return <PasswordRecoveryScreen mode="forgot" />;
}
