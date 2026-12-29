"use client";
import { Check, ChevronsRight, Plus } from "lucide-react";
import Link from "next/link";
import { useShell } from "@/components/shell/shell-context";
import { Button, buttonVariants } from "@/components/ui/button";
import { usePageMutations } from "@/hooks/queries";
import { useFeatureMutations, useFeatures, type FeatureCard as Feature } from "@/hooks/use-features";
import { featureUI } from "@/marketplace/registry.client";

export function MarketplaceView({ workspaceId }: { workspaceId: string }) {
  const { sidebarOpen, toggleSidebar } = useShell();
  const { data, error } = useFeatures(workspaceId);

  return (
    <div className="scrollbar-thin h-full overflow-y-auto" data-testid="marketplace">
      <div className="flex h-11 items-center px-3">
        {!sidebarOpen && (
          <button
            type="button"
            onClick={toggleSidebar}
            title="Open sidebar (⌘\)"
            className="ui-hover flex size-7 items-center justify-center rounded-md"
          >
            <ChevronsRight className="size-4" />
          </button>
        )}
      </div>
      <div className="mx-auto w-full max-w-[900px] px-24 pt-10 pb-24">
        <h1 className="text-[40px] leading-tight font-bold">Marketplace</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add ready-made features to this workspace.
          {data && !data.canManage && " Only workspace owners can enable or disable them."}
        </p>
        {error && <p className="mt-8 text-sm text-muted-foreground">Could not load the marketplace.</p>}
        {data?.features.length === 0 && (
          <p className="mt-8 text-sm text-muted-foreground">No feature is available yet.</p>
        )}
        <ul className="mt-8 space-y-3">
          {data?.features.map((f) => (
            <FeatureCard
              key={f.key}
              feature={f}
              canManage={data.canManage}
              canEdit={data.canEdit}
              workspaceId={workspaceId}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}

function FeatureCard({
  feature,
  canManage,
  canEdit,
  workspaceId,
}: {
  feature: Feature;
  canManage: boolean;
  canEdit: boolean;
  workspaceId: string;
}) {
  const { enable, disable, addPage } = useFeatureMutations(workspaceId);
  const { restore } = usePageMutations(workspaceId);
  const { enabled, page } = feature;
  const extra = featureUI[feature.key]?.addPage;
  const pending = enable.isPending || disable.isPending || addPage.isPending || restore.isPending;

  return (
    <li className="flex gap-4 rounded-lg border border-border p-4" data-testid={`feature-${feature.key}`}>
      <span className="text-3xl leading-none" aria-hidden>
        {feature.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h2 className="font-medium">{feature.name}</h2>
          {enabled && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground" data-testid="feature-enabled">
              <Check className="size-3.5" /> Enabled
            </span>
          )}
        </div>
        <p className="mt-1 text-sm">{feature.description}</p>
        <p className="mt-1 text-xs text-muted-foreground">Includes: {feature.includes.join(", ")}</p>
        {canEdit && extra && page && !page.archived && (
          <Button
            variant="link"
            className="mt-2 h-auto p-0"
            disabled={pending}
            onClick={() => addPage.mutate(extra.create)}
            data-testid="feature-add-page"
          >
            <Plus className="size-4" /> {extra.label}
          </Button>
        )}
        {enabled && page?.archived && <p className="mt-2 text-sm text-muted-foreground">Its page is in the trash.</p>}
      </div>
      <div className="flex shrink-0 items-start gap-2">
        {page && !page.archived && (
          <Link href={`/${workspaceId}/${page.id}`} className={buttonVariants({ variant: "outline" })}>
            Open
          </Link>
        )}
        {canManage && enabled && page?.archived && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => restore.mutate(page.id)}
            data-testid="feature-restore"
          >
            Restore
          </Button>
        )}
        {canManage && (!enabled || !page) && (
          <Button disabled={pending} onClick={() => enable.mutate(feature)} data-testid="feature-enable">
            {enabled ? "Set up again" : "Enable"}
          </Button>
        )}
        {canManage && enabled && (
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => disable.mutate(feature)}
            data-testid="feature-disable"
          >
            Disable
          </Button>
        )}
      </div>
    </li>
  );
}
