"use client";
import { createContext, useContext } from "react";

export interface ShellState {
  workspaceId: string;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  openSearch: () => void;
  openSettings: () => void;
}

export const ShellContext = createContext<ShellState | null>(null);

export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell doit être utilisé dans <AppShell>");
  return ctx;
}
