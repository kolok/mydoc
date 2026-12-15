"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CommandMenu } from "@/components/search/command-menu";
import { Sidebar } from "@/components/sidebar/sidebar";
import { SettingsDialog } from "@/components/sidebar/settings-dialog";
import { cn } from "@/lib/utils";
import { ShellContext } from "./shell-context";

const MIN = 220;
const MAX = 480;

export function AppShell({ workspaceId, children }: { workspaceId: string; children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [width, setWidth] = useState(260);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const resizing = useRef(false);

  useEffect(() => {
    const w = Number(localStorage.getItem("mydoc:sidebar-width"));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (w >= MIN && w <= MAX) setWidth(w);
    if (localStorage.getItem("mydoc:sidebar-open") === "0") setSidebarOpen(false);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((o) => {
      localStorage.setItem("mydoc:sidebar-open", o ? "0" : "1");
      return !o;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === "k" || e.key === "p")) {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
      if (mod && e.key === "\\") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSidebar]);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    resizing.current = true;
    const onMove = (ev: PointerEvent) => {
      if (!resizing.current) return;
      setWidth(Math.min(MAX, Math.max(MIN, ev.clientX)));
    };
    const onUp = (ev: PointerEvent) => {
      resizing.current = false;
      localStorage.setItem("mydoc:sidebar-width", String(Math.min(MAX, Math.max(MIN, ev.clientX))));
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const ctx = useMemo(
    () => ({
      workspaceId,
      sidebarOpen,
      toggleSidebar,
      openSearch: () => setSearchOpen(true),
      openSettings: () => setSettingsOpen(true),
    }),
    [workspaceId, sidebarOpen, toggleSidebar],
  );

  return (
    <ShellContext.Provider value={ctx}>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <aside
          className={cn(
            "group/sidebar relative shrink-0 overflow-hidden bg-sidebar transition-[width] duration-200 ease-out",
            !sidebarOpen && "w-0!",
          )}
          style={{ width }}
          data-testid="sidebar"
        >
          <div className="h-full" style={{ width }}>
            <Sidebar />
          </div>
          <div
            onPointerDown={startResize}
            onDoubleClick={toggleSidebar}
            className="absolute top-0 right-0 z-10 h-full w-1 cursor-col-resize transition-colors hover:bg-border"
          />
          <div className="pointer-events-none absolute top-0 right-0 h-full w-px bg-sidebar-border" />
        </aside>
        <main className="relative flex min-w-0 flex-1 flex-col">{children}</main>
      </div>
      <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </ShellContext.Provider>
  );
}
