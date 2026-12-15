"use client";
import { Check, ChevronsUpDown, LogOut, Moon, Plus, Settings, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useShell } from "@/components/shell/shell-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSidebar } from "@/hooks/queries";
import { signOut } from "@/lib/auth/client";
import { createWorkspace } from "@/server/actions/workspaces";

export function WorkspaceSwitcher() {
  const { workspaceId, openSettings } = useShell();
  const { data } = useSidebar(workspaceId);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const current = data?.workspaces.find((w) => w.id === workspaceId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            data-testid="workspace-switcher"
            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 text-left notion-hover"
          />
        }
      >
        <span className="flex size-5 shrink-0 items-center justify-center rounded bg-secondary text-xs">
          {current?.icon ?? current?.name?.[0] ?? "·"}
        </span>
        <span className="truncate font-medium text-foreground">{current?.name ?? "…"}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-faint" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72" align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{data?.user.email}</DropdownMenuLabel>
        </DropdownMenuGroup>
        {data?.workspaces.map((w) => (
          <DropdownMenuItem key={w.id} onClick={() => router.push(`/${w.id}`)}>
            <span className="flex size-5 items-center justify-center rounded bg-secondary text-xs">
              {w.icon ?? w.name[0]}
            </span>
            <span className="flex-1 truncate">{w.name}</span>
            {w.id === workspaceId && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem
          onClick={async () => {
            const name = prompt("Nom du nouvel espace de travail");
            if (!name) return;
            const ws = await createWorkspace(name);
            router.push(`/${ws.id}`);
          }}
        >
          <Plus /> Créer un espace de travail
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={openSettings}>
          <Settings /> Paramètres et membres
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          {resolvedTheme === "dark" ? <Sun /> : <Moon />}
          {resolvedTheme === "dark" ? "Thème clair" : "Thème sombre"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          data-testid="logout"
          onClick={async () => {
            await signOut();
            router.replace("/login");
            router.refresh();
          }}
        >
          <LogOut /> Se déconnecter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
