import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authConfig } from "@/lib/auth.config";
import { autentikasiKredensial } from "@/lib/services/login";
import { segarkanNamaToken } from "@/lib/services/session-token";

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: (kredensial) => autentikasiKredensial(kredensial),
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) token.id = user.id;
      // Dipicu `unstable_update` setelah profil diubah: ambil nama terbaru.
      if (trigger === "update") return segarkanNamaToken(token);
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) session.user.id = token.id as string;
      return session;
    },
  },
});
