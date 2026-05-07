"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { GameOfDayUi } from "@/lib/locale-ui";

const GotdUiContext = createContext<GameOfDayUi | null>(null);

export function GotdUiProvider({ value, children }: { value: GameOfDayUi; children: ReactNode }) {
  return <GotdUiContext.Provider value={value}>{children}</GotdUiContext.Provider>;
}

export function useGotdUi(): GameOfDayUi {
  const v = useContext(GotdUiContext);
  if (!v) throw new Error("useGotdUi must be used within GotdUiProvider");
  return v;
}
