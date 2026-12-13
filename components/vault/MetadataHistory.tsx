"use client";

import { createContext, type ReactNode } from "react";
import type { MetadataHistory } from "@/lib/metadataSearch";

export const HistoryContext = createContext<MetadataHistory>({
  filmStock: [], filmFormat: [], frameSize: [], camera: [], lens: [], lab: [], sensorFormat: [],
});

export function MetadataHistoryProvider({ history, children }: { history: MetadataHistory; children: ReactNode }) {
  return <HistoryContext.Provider value={history}>{children}</HistoryContext.Provider>;
}
