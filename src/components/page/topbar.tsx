"use client";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { formatDistanceToNow } from "date-fns";
import { enUS } from "date-fns/locale";
import {
  ChevronsRight,
  Copy,
  Link as LinkIcon,
  MessageSquare,
  MoreHorizontal,
  MoveHorizontal,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { useShell } from "@/components/shell/shell-context";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { usePageMutations, type PageDetail } from "@/hooks/queries";
import { useCollaborators } from "@/lib/collab/client";
import { cn } from "@/lib/utils";

export function Topbar({
  detail,
  provider,
  comments,
}: {
  detail: PageDetail;
  provider: HocuspocusProvider | null;
  /** Comments panel toggle (absent for database pages). */
  comments?: { open: boolean; count: number; toggle: () => void };
}) {
  const { workspaceId, sidebarOpen, toggleSidebar, openSettings } = useShell();
  const m = usePageMutations(workspaceId);
  const { page } = detail;
  const collaborators = useCollaborators(provider);
  const crumbs = [...detail.breadcrumb, { id: page.id, title: page.title, icon: page.icon, kind: page.kind }];

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 px-3 text-sm" data-testid="topbar">
      {!sidebarOpen && (
        <button
          type="button"
          onClick={toggleSidebar}
          className="flex size-7 items-center justify-center rounded-md notion-hover"
          title="Open sidebar"
        >
          <ChevronsRight className="size-4" />
        </button>
      )}
      <nav className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden" data-testid="breadcrumb">
        {crumbs.map((c, i) => (
          <span key={c.id} className="flex min-w-0 items-center gap-0.5">
            {i > 0 && <span className="px-0.5 text-faint">/</span>}
            <Link
              href={`/${workspaceId}/${c.id}`}
              className={cn(
                "flex min-w-0 items-center gap-1.5 rounded px-1.5 py-0.5 notion-hover",
                i < crumbs.length - 1 && "max-w-[160px]",
              )}
            >
              <PageIcon icon={c.icon} kind={c.kind} size={16} />
              <span className="truncate">{pageTitle(c.title)}</span>
            </Link>
          </span>
        ))}
      </nav>
      <span className="hidden shrink-0 text-xs text-faint md:inline">
        Edited {formatDistanceToNow(new Date(page.updatedAt), { addSuffix: true, locale: enUS })}
      </span>
      <div className="flex -space-x-1.5" data-testid="collaborators">
        {collaborators.slice(0, 5).map((c) => (
          <Tooltip key={c.clientId}>
            <TooltipTrigger
              render={
                <span
                  className="flex size-6 items-center justify-center rounded-full border-2 border-background text-[11px] font-medium text-white"
                  style={{ background: c.color }}
                />
              }
            >
              {c.name[0]?.toUpperCase()}
            </TooltipTrigger>
            <TooltipContent>{c.name}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      <button type="button" onClick={openSettings} className="rounded-md px-2 py-1 notion-hover">
        Partager
      </button>
      {comments && (
        <button
          type="button"
          title={comments.open ? "Hide comments" : "View all comments"}
          aria-pressed={comments.open}
          data-testid="comments-toggle"
          onClick={comments.toggle}
          className={cn("flex h-7 items-center gap-1 rounded-md px-1.5 notion-hover", comments.open && "bg-accent")}
        >
          <MessageSquare className="size-4" />
          {comments.count > 0 && (
            <span className="text-xs text-muted-foreground" data-testid="comments-count">
              {comments.count}
            </span>
          )}
        </button>
      )}
      <button
        type="button"
        title={detail.isFavorite ? "Remove from favorites" : "Add to favorites"}
        data-testid="favorite-toggle"
        onClick={() => m.favorite.mutate(page.id)}
        className="flex size-7 items-center justify-center rounded-md notion-hover"
      >
        <Star className={cn("size-4", detail.isFavorite && "fill-[#f6c050] text-[#f6c050]")} />
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label="Plus d'actions"
              className="flex size-7 items-center justify-center rounded-md notion-hover"
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuCheckboxItem
            checked={page.fullWidth === "1"}
            disabled={!detail.canEdit}
            onCheckedChange={(v) => m.update.mutate({ id: page.id, patch: { fullWidth: v } })}
          >
            <MoveHorizontal /> Full width
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast("Link copied");
            }}
          >
            <LinkIcon /> Copy link
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!detail.canEdit} onClick={() => m.duplicate.mutate(page.id)}>
            <Copy /> Duplicate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" disabled={!detail.canEdit} onClick={() => m.archive.mutate(page.id)}>
            <Trash2 /> Move to trash
          </DropdownMenuItem>
          {detail.lastEditedByName && (
            <div className="px-2 pt-2 pb-1 text-xs text-muted-foreground">
              Last edited time par {detail.lastEditedByName}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
