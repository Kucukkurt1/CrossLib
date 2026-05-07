import type { NextAuthConfig } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

// Edge-safe config — no nodemailer, no Prisma adapter
// Used by middleware which runs on the Edge Runtime
export const authConfig: NextAuthConfig = {
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
          }),
        ]
      : []),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
    verifyRequest: "/login/verify",
  },
  callbacks: {
    authorized({ auth }) {
      return !!auth?.user;
    },
  },
};
