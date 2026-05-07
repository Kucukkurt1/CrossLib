import { z } from "zod";

export const registerBodySchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(/^[a-zA-Z0-9_-]+$/, "Only letters, numbers, underscores, and hyphens"),
  email: z.string().trim().email("Enter a valid email address").max(254, "Email is too long"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128, "Password is too long"),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/** Lowercase + trim — must match stored `User.email` and `CredentialIdentity.emailNorm`. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
