"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { orRefused } from "@/lib/refusal";
import {
  archivePage,
  createPage,
  duplicatePage,
  getPageDetail,
  getSidebar,
  movePage,
  restorePage,
  toggleFavorite,
  updatePage,
  type SidebarPage,
} from "@/server/actions/pages";
import { getMembers } from "@/server/actions/workspaces";

export const qk = {
  sidebar: (ws: string) => ["sidebar", ws] as const,
  page: (id: string) => ["page", id] as const,
  database: (id: string) => ["database", id] as const,
  trash: (ws: string) => ["trash", ws] as const,
  features: (ws: string) => ["features", ws] as const,
  members: (ws: string) => ["members", ws] as const,
};

export type SidebarData = Awaited<ReturnType<typeof getSidebar>>;
export type PageDetail = Awaited<ReturnType<typeof getPageDetail>>;

export function useSidebar(workspaceId: string) {
  return useQuery({ queryKey: qk.sidebar(workspaceId), queryFn: () => getSidebar(workspaceId) });
}

/** Workspace members (and pending invites), shared by the settings dialog, `@` mentions and comments. */
export const membersQuery = (workspaceId: string) => ({
  queryKey: qk.members(workspaceId),
  queryFn: () => getMembers(workspaceId),
  staleTime: 60_000,
});

export function useMembers(workspaceId: string, opts: { enabled?: boolean } = {}) {
  return useQuery({ ...membersQuery(workspaceId), enabled: opts.enabled ?? true });
}

export function usePageDetail(pageId: string) {
  return useQuery({ queryKey: qk.page(pageId), queryFn: () => getPageDetail(pageId) });
}

function onError(e: unknown) {
  toast.error(e instanceof Error ? e.message : "An error occurred");
}

/** All page mutations with optimistic sidebar and page updates. */
export function usePageMutations(workspaceId: string) {
  const qc = useQueryClient();
  const router = useRouter();
  const invalidate = () => qc.invalidateQueries({ queryKey: qk.sidebar(workspaceId) });

  const patchSidebarPage = (id: string, patch: Partial<SidebarPage>) =>
    qc.setQueryData<SidebarData>(qk.sidebar(workspaceId), (d) =>
      d ? { ...d, pages: d.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)) } : d,
    );

  const create = useMutation({
    mutationFn: createPage,
    onSuccess: (p, vars) => {
      invalidate();
      if (vars.parentId) qc.invalidateQueries({ queryKey: qk.database(vars.parentId) });
      router.push(`/${workspaceId}/${p.id}`);
    },
    onError,
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Parameters<typeof updatePage>[1] }) => updatePage(id, patch),
    onMutate: ({ id, patch }) => {
      const sp: Partial<SidebarPage> = {};
      if (patch.title !== undefined) sp.title = patch.title;
      if (patch.icon !== undefined) sp.icon = patch.icon;
      patchSidebarPage(id, sp);
      qc.setQueryData<PageDetail>(qk.page(id), (d) =>
        d
          ? {
              ...d,
              page: {
                ...d.page,
                ...(patch.title !== undefined && { title: patch.title }),
                ...(patch.icon !== undefined && { icon: patch.icon }),
                ...(patch.coverUrl !== undefined && { coverUrl: patch.coverUrl }),
                ...(patch.fullWidth !== undefined && { fullWidth: patch.fullWidth ? "1" : "0" }),
              },
            }
          : d,
      );
    },
    onSuccess: (p) => {
      if (p.parentKind === "database" && p.parentId) qc.invalidateQueries({ queryKey: qk.database(p.parentId) });
    },
    onError: (e) => {
      onError(e);
      invalidate();
    },
  });

  const move = useMutation({
    mutationFn: ({ id, target }: { id: string; target: Parameters<typeof movePage>[1] }) =>
      orRefused(movePage(id, target)),
    onSettled: (_r, _e, { id }) => {
      invalidate();
      qc.invalidateQueries({ queryKey: qk.page(id) });
    },
    onError,
  });

  const archive = useMutation({
    mutationFn: (id: string) => orRefused(archivePage(id)),
    onMutate: (id) => {
      qc.setQueryData<SidebarData>(qk.sidebar(workspaceId), (d) =>
        d ? { ...d, pages: d.pages.filter((p) => p.id !== id) } : d,
      );
    },
    onSuccess: (_r, id) => {
      toast("Page moved to trash", {
        action: { label: "Undo", onClick: () => restore.mutate(id) },
      });
      qc.invalidateQueries({ queryKey: qk.page(id) });
      qc.invalidateQueries({ queryKey: qk.trash(workspaceId) });
      qc.invalidateQueries({ queryKey: qk.features(workspaceId) });
      qc.invalidateQueries({ queryKey: ["database"] });
    },
    onSettled: invalidate,
    onError,
  });

  const restore = useMutation({
    mutationFn: restorePage,
    onSuccess: (_r, id) => {
      qc.invalidateQueries({ queryKey: qk.page(id) });
      qc.invalidateQueries({ queryKey: qk.trash(workspaceId) });
      qc.invalidateQueries({ queryKey: qk.features(workspaceId) });
      qc.invalidateQueries({ queryKey: ["database"] });
    },
    onSettled: invalidate,
    onError,
  });

  const duplicate = useMutation({
    mutationFn: duplicatePage,
    onSuccess: (p) => router.push(`/${workspaceId}/${p.id}`),
    onSettled: invalidate,
    onError,
  });

  const favorite = useMutation({
    mutationFn: toggleFavorite,
    onMutate: (id) => {
      qc.setQueryData<SidebarData>(qk.sidebar(workspaceId), (d) =>
        d
          ? {
              ...d,
              favorites: d.favorites.includes(id) ? d.favorites.filter((f) => f !== id) : [...d.favorites, id],
            }
          : d,
      );
      qc.setQueryData<PageDetail>(qk.page(id), (d) => (d ? { ...d, isFavorite: !d.isFavorite } : d));
    },
    onSettled: invalidate,
    onError,
  });

  return { create, update, move, archive, restore, duplicate, favorite };
}
