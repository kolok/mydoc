"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { disableFeature, enableFeature, listFeatures } from "@/server/actions/features";
import { qk } from "./queries";

export type FeatureCard = Awaited<ReturnType<typeof listFeatures>>["features"][number];

export function useFeatures(workspaceId: string) {
  return useQuery({ queryKey: qk.features(workspaceId), queryFn: () => listFeatures(workspaceId) });
}

export function useFeatureMutations(workspaceId: string) {
  const qc = useQueryClient();
  const router = useRouter();
  const onSettled = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.features(workspaceId) }),
      qc.invalidateQueries({ queryKey: qk.sidebar(workspaceId) }),
    ]);
  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "An error occurred");

  const enable = useMutation({
    mutationFn: (feature: FeatureCard) => enableFeature(workspaceId, feature.key),
    onSuccess: (page, feature) => {
      if (page.archived) toast(`${feature.name} is enabled, but its page is in the trash`);
      else router.push(`/${workspaceId}/${page.id}`);
    },
    onSettled,
    onError,
  });
  const disable = useMutation({
    mutationFn: (feature: FeatureCard) => disableFeature(workspaceId, feature.key),
    onSuccess: (_r, feature) => toast(`${feature.name} is disabled. Its pages are kept.`),
    onSettled,
    onError,
  });
  const addPage = useMutation({
    mutationFn: (create: (workspaceId: string) => Promise<string>) => create(workspaceId),
    onSuccess: (pageId) => router.push(`/${workspaceId}/${pageId}`),
    onSettled,
    onError,
  });
  return { enable, disable, addPage };
}
