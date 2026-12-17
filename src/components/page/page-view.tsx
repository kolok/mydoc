"use client";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import dynamic from "next/dynamic";
import { useState } from "react";
import { DatabaseView } from "@/components/database/database-view";
import { RowProperties } from "@/components/database/row-properties";
import { usePageDetail, usePageMutations, useSidebar } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import { PageHeader } from "./page-header";
import { Topbar } from "./topbar";

const Editor = dynamic(() => import("@/components/editor/editor"), { ssr: false });

export function PageView({
  pageId,
  workspaceId,
  peek = false,
}: {
  pageId: string;
  workspaceId: string;
  peek?: boolean;
}) {
  const { data: detail, isLoading, error } = usePageDetail(pageId);
  const { data: sidebar } = useSidebar(workspaceId);
  const { restore } = usePageMutations(workspaceId);
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [openThreadCount, setOpenThreadCount] = useState(0);

  if (error) return <div className="p-10 text-sm text-muted-foreground">Could not load page.</div>;
  if (isLoading || !detail || !sidebar) return <PageSkeleton />;

  const { page } = detail;
  const isDatabase = page.kind === "database";
  const full = page.fullWidth === "1" || (isDatabase && !peek);
  const showComments = commentsOpen && !peek && !isDatabase;
  const contentClass = cn("mx-auto w-full", peek ? "px-12" : full ? "px-24" : "max-w-[900px] px-24");
  const focusEditor = () => {
    const el = document.querySelector<HTMLElement>(".notion-editor [contenteditable=true]");
    el?.focus();
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="page-view" data-page-id={pageId}>
      {!peek && (
        <Topbar
          detail={detail}
          provider={provider}
          comments={
            isDatabase
              ? undefined
              : { open: commentsOpen, count: openThreadCount, toggle: () => setCommentsOpen((o) => !o) }
          }
        />
      )}
      <div className={cn("scrollbar-thin min-h-0 flex-1 overflow-y-auto", showComments && "pr-[360px]")}>
        {page.archivedAt && (
          <div
            className="flex items-center justify-center gap-3 bg-[#eb5757] px-4 py-2 text-sm text-white"
            data-testid="archived-banner"
          >
            This page is in trash.
            <button
              type="button"
              className="rounded border border-white/60 px-2 py-0.5 hover:bg-white/10"
              onClick={() => restore.mutate(pageId)}
            >
              Restore page
            </button>
          </div>
        )}
        <PageHeader detail={detail} workspaceId={workspaceId} contentClass={contentClass} onEnter={focusEditor} />
        {isDatabase ? (
          <div className={cn(peek ? "px-12" : "px-24", "pb-24")}>
            <DatabaseView databaseId={pageId} />
          </div>
        ) : (
          <div className={cn(contentClass, "pb-[30vh]")}>
            {page.parentKind === "database" && page.parentId && (
              <RowProperties rowId={pageId} databaseId={page.parentId} />
            )}
            <Editor
              pageId={pageId}
              workspaceId={workspaceId}
              editable={detail.canEdit && !page.archivedAt}
              canComment={detail.canEdit && !page.archivedAt}
              user={{ id: sidebar.user.id, name: sidebar.user.name }}
              onProvider={setProvider}
              commentsOpen={showComments}
              onCommentsOpenChange={setCommentsOpen}
              onOpenThreadCount={setOpenThreadCount}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[900px] space-y-4 px-24 pt-28">
      <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
      <div className="h-4 w-full animate-pulse rounded bg-muted" />
      <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
    </div>
  );
}
