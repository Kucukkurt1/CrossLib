import type { LibraryEntry, PlatformAccount } from "@prisma/client";

export interface ConnectInput {
  userId: string;
  // generic key-value — each adapter picks what it needs
  data: Record<string, string>;
}

export interface SyncResult {
  added: number;
  updated: number;
  total: number;
  errors: string[];
}

export interface PlatformAdapter {
  connect(input: ConnectInput): Promise<PlatformAccount>;
  syncLibrary(account: PlatformAccount): Promise<SyncResult>;
  refreshAuth?(account: PlatformAccount): Promise<void>;
}

export type RawLibraryGame = {
  platformGameId: string;
  name: string;
  playtimeMinutes: number;
  lastPlayedAt?: Date | null;
  acquiredAt?: Date | null;
  installed?: boolean;
  /** Optional: IGDB id if the adapter can resolve it */
  igdbId?: number | null;
  /** Optional: cover image URL provided directly by the platform */
  coverUrl?: string | null;
};
