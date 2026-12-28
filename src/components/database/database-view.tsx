"use client";
import { Maximize2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { PageView } from "@/components/page/page-view";
import { useShell } from "@/components/shell/shell-context";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { usePageMutations } from "@/hooks/queries";
import { useDatabaseMutations, useDatabaseQuery } from "@/hooks/use-database";
import { prefillFromFilters, visibleProperties, type ViewConfig } from "@/lib/database-engine";
import { featureUI } from "@/marketplace/registry.client";
import { BoardView } from "./board-view";
import { CalendarView } from "./calendar-view";
import { DatabaseContext, type DatabaseCtx } from "./context";
import { GalleryView } from "./gallery-view";
import { ListView } from "./list-view";
import { TableView } from "./table-view";
import { Toolbar, FilterSortBar } from "./toolbar";
import { ViewTabs } from "./view-tabs";

export function DatabaseView({ databaseId, inline = false }: { databaseId: string; inline?: boolean }) {
  const { workspaceId } = useShell();
  const { data, isLoading, error } = useDatabaseQuery(databaseId);
  const mutations = useDatabaseMutations(databaseId);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [peekId, setPeekId] = useState<string | null>(null);

  const view = data?.views.find((v) => v.id === activeViewId) ?? data?.views[0];
  const { editView } = mutations;
  const updateConfig = useCallback(
    (config: Partial<ViewConfig>) => {
      if (view) editView.mutate({ id: view.id, config });
    },
    [view, editView],
  );

  const ctx = useMemo<DatabaseCtx | null>(() => {
    if (!data || !view) return null;
    const titleProp = data.properties.find((p) => p.type === "title") ?? data.properties[0];
    return {
      databaseId,
      workspaceId,
      data,
      view,
      mutations,
      canEdit: data.canEdit,
      visibleProps: visibleProperties(data.properties, view.config),
      titleProp,
      openRow: setPeekId,
      addRow: (properties, onCreated) =>
        mutations.addRow.mutate(
          {
            properties: {
              ...prefillFromFilters(view.config.filters ?? [], data.properties, data.filterValues),
              ...properties,
            },
          },
          { onSuccess: (row) => onCreated?.(row.id) },
        ),
      updateConfig,
    };
  }, [data, view, databaseId, workspaceId, mutations, updateConfig]);

  if (error) return <div className="py-4 text-sm text-muted-foreground">Database unavailable.</div>;
  if (isLoading || !ctx || !view) return <div className="h-32 animate-pulse rounded bg-muted/50" />;

  const Banner = ctx.data.feature ? featureUI[ctx.data.feature]?.DatabaseBanner : undefined;

  return (
    <DatabaseContext.Provider value={ctx}>
      <div className="w-full" data-testid="database-view" data-database-id={databaseId}>
        {inline && (
          <InlineTitle databaseId={databaseId} title={ctx.data.database.title} icon={ctx.data.database.icon} />
        )}
        {Banner && <Banner data={ctx.data} />}
        <div className="flex min-h-10 items-center gap-2 border-b">
          <ViewTabs activeId={view.id} onSelect={setActiveViewId} />
          <Toolbar search={search} onSearch={setSearch} />
        </div>
        <FilterSortBar />
        <div className="relative">
          {view.type === "table" && <TableView search={search} />}
          {view.type === "board" && <BoardView search={search} />}
          {view.type === "list" && <ListView search={search} />}
          {view.type === "gallery" && <GalleryView search={search} />}
          {view.type === "calendar" && <CalendarView search={search} />}
        </div>
      </div>
      <Sheet open={Boolean(peekId)} onOpenChange={(o) => !o && setPeekId(null)}>
        <SheetContent
          side="right"
          className="gap-0 p-0 data-[side=right]:w-[min(960px,92vw)] data-[side=right]:sm:max-w-none"
          showCloseButton={false}
        >
          <SheetTitle className="sr-only">Peek</SheetTitle>
          {peekId && (
            <div className="flex h-full flex-col" data-testid="row-peek">
              <div className="flex h-11 shrink-0 items-center gap-1 px-3">
                <button
                  type="button"
                  onClick={() => setPeekId(null)}
                  className="flex size-7 items-center justify-center rounded-md ui-hover"
                  aria-label="Close"
                >
                  <X className="size-4" />
                </button>
                <Link
                  href={`/${workspaceId}/${peekId}`}
                  className="flex size-7 items-center justify-center rounded-md ui-hover"
                  title="Open as full page"
                >
                  <Maximize2 className="size-4" />
                </Link>
              </div>
              <div className="min-h-0 flex-1">
                <PageView pageId={peekId} workspaceId={workspaceId} peek />
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </DatabaseContext.Provider>
  );
}

function InlineTitle({ databaseId, title, icon }: { databaseId: string; title: string; icon: string | null }) {
  const { workspaceId } = useShell();
  const { update } = usePageMutations(workspaceId);
  return (
    <div className="mb-1 flex items-center gap-1.5 pt-2">
      <Link href={`/${workspaceId}/${databaseId}`} className="rounded p-0.5 ui-hover">
        <PageIcon icon={icon} kind="database" size={22} />
      </Link>
      <input
        key={title}
        defaultValue={title}
        placeholder="Untitled"
        aria-label="Database title"
        className="min-w-0 flex-1 bg-transparent text-xl font-bold outline-none placeholder:text-foreground/25"
        onBlur={(e) => e.target.value !== title && update.mutate({ id: databaseId, patch: { title: e.target.value } })}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <span className="sr-only">{pageTitle(title)}</span>
    </div>
  );
}
