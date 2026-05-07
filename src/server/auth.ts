import NextAuth from "next-auth";
import { cache } from "react";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { PrismaAdapter } from "@auth/prisma-adapter";
import EmailProvider from "next-auth/providers/email";
import { db } from "@/server/db";
import { authConfig } from "./auth.config";
import { normalizeUsername, normalizeEmail } from "@/lib/auth-register";
import { findCredentialWithUser } from "./credential-identity";

// Full config — runs only in Node.js runtime (API routes, server components)
// Includes nodemailer-based EmailProvider and Prisma adapter
export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      id: "credentials",
      name: "CrossLib account",
      credentials: {
        username: { label: "Username or email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username = credentials?.username;
        const password = credentials?.password;
        if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
          return null;
        }
        const trimmed = username.trim();
        const row = await findCredentialWithUser(
          trimmed.includes("@")
            ? { emailNorm: normalizeEmail(trimmed) }
            : { usernameNorm: normalizeUsername(trimmed) }
        );
        if (!row) return null;
        const ok = await compare(password, row.passwordHash);
        if (!ok) return null;
        return {
          id: row.user.id,
          name: row.user.name,
          email: row.user.email,
          image: row.user.image,
        };
      },
    }),
    ...authConfig.providers,
    // Email magic link — only when EMAIL_SERVER env is set
    ...(process.env.EMAIL_SERVER
      ? [
          EmailProvider({
            server: process.env.EMAIL_SERVER,
            from: process.env.EMAIL_FROM ?? "noreply@crosslib.app",
          }),
        ]
      : []),
  ],
  callbacks: {
    /**
     * JWT strategy: the browser session is encoded in the JWT — Prisma `Session` rows are not
     * read on each request. The Prisma adapter still creates/links `User`, `Account`, and may
     * write `Session` for OAuth flows; `session.user.id` must always mirror the DB user id here
     * so it persists across devices when the same user signs in again.
     */
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      if (!token.id && token.sub) {
        token.id = token.sub;
      }
      return token;
    },
    session({ session, token }) {
      const id = (token.id as string | undefined) ?? token.sub;
      if (id) {
        session.user.id = id;
      }
      return session;
    },
  },
});

/** One session/JWT resolution per React server request (layout + pages in the same pass share work). */
export const getAuthSession = cache(auth);

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}
