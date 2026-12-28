"use client";
import { ChevronsLeft, Home, Plus, Search, Settings, SquarePen, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePageMutations, useSidebar } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import { FavoritesSection } from "./favorites";
import { PageTree } from "./page-tree";
import { TrashPanel } from "./trash-panel";
import { WorkspaceSwitcher } from "./workspace-switcher";

export function Sidebar() {
  const { workspaceId, toggleSidebar, openSearch, openSettings } = useShell();
  const { data } = useSidebar(workspaceId);
  const { create } = usePageMutations(workspaceId);
  const [privateOpen, setPrivateOpen] = useState(true);
  const canEdit = data?.role !== "viewer";

  return (
    <div className="flex h-full flex-col text-sm text-sidebar-foreground select-none">
      <div className="flex items-center gap-1 px-2 pt-2 pb-1">
        <WorkspaceSwitcher />
        <button
          type="button"
          onClick={toggleSidebar}
          title="Close sidebar (⌘\)"
          className="ui-hover flex size-7 items-center justify-center rounded-md opacity-0 transition-opacity group-hover/sidebar:opacity-100"
        >
          <ChevronsLeft className="size-4" />
        </button>
        {canEdit && (
          <button
            type="button"
            title="New page"
            data-testid="sidebar-new-page-icon"
            onClick={() => create.mutate({ workspaceId })}
            className="ui-hover flex size-7 items-center justify-center rounded-md"
          >
            <SquarePen className="size-4" />
          </button>
        )}
      </div>
      <nav className="space-y-px px-2 pb-2">
        <SidebarItem icon={<Search className="size-4" />} onClick={openSearch} shortcut="⌘K">
          Search
        </SidebarItem>
        <SidebarItem icon={<Home className="size-4" />} href="/">
          Home
        </SidebarItem>
        <SidebarItem icon={<Settings className="size-4" />} onClick={openSettings}>
          Settings and members
        </SidebarItem>
        {data?.hasMarketplace && (
          <SidebarItem icon={<Store className="size-4" />} href={`/${workspaceId}/marketplace`}>
            Marketplace
          </SidebarItem>
        )}
      </nav>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {data && <FavoritesSection data={data} />}
        <div className="group/section mt-3">
          <div className="flex h-7 items-center rounded-md pr-1 pl-2 text-xs font-medium text-muted-foreground ui-hover">
            <button type="button" className="flex-1 text-left" onClick={() => setPrivateOpen((o) => !o)}>
              Pages
            </button>
            {canEdit && (
              <button
                type="button"
                title="Add page"
                data-testid="sidebar-add-page"
                onClick={() => create.mutate({ workspaceId })}
                className="flex size-5 items-center justify-center rounded opacity-0 group-hover/section:opacity-100 hover:bg-hover"
              >
                <Plus className="size-3.5" />
              </button>
            )}
          </div>
          {privateOpen && data && <PageTree data={data} canEdit={canEdit} />}
        </div>
        {canEdit && (
          <SidebarItem
            icon={<Plus className="size-4" />}
            onClick={() => create.mutate({ workspaceId })}
            className="mt-1"
          >
            New page
          </SidebarItem>
        )}
        <Popover>
          <PopoverTrigger
            render={
              <button
                type="button"
                data-testid="trash-button"
                className="mt-3 flex h-7 w-full items-center gap-2 rounded-md px-2 text-left ui-hover"
              />
            }
          >
            <Trash2 className="size-4" />
            <span>Trash</span>
          </PopoverTrigger>
          <PopoverContent side="right" align="end" className="w-[400px] p-0">
            <TrashPanel workspaceId={workspaceId} />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

function SidebarItem({
  icon,
  children,
  onClick,
  href,
  shortcut,
  className,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  shortcut?: string;
  className?: string;
}) {
  const content = (
    <>
      <span className="flex size-5 items-center justify-center text-muted-foreground">{icon}</span>
      <span className="flex-1 truncate">{children}</span>
      {shortcut && <span className="text-xs text-faint">{shortcut}</span>}
    </>
  );
  const cls = cn("flex h-7 w-full items-center gap-2 rounded-md px-2 text-left ui-hover", className);
  if (href) {
    return (
      <Link href={href} className={cls}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {content}
    </button>
  );
}
