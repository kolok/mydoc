"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { orRefused } from "@/lib/refusal";
import { previewSprintChange, setCurrentSprint } from "./actions";

/** Recomputed each time the dialog opens. */
export function useSprintPreview(sprintsDatabaseId: string) {
  return useQuery({
    queryKey: ["sprint-preview", sprintsDatabaseId],
    queryFn: () => previewSprintChange(sprintsDatabaseId),
    staleTime: 0,
    gcTime: 0,
  });
}

export function useSetCurrentSprint(sprintsDatabaseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { nextId: string; currentId: string | null }) =>
      orRefused(setCurrentSprint(sprintsDatabaseId, v.nextId, v.currentId)),
    onError: (e) => toast.error(e instanceof Error ? e.message : "An error occurred"),
    // Tasks and sprints both change, and any of them may be open.
    onSettled: () =>
      Promise.all(
        [["database"], ["page"], ["sprint-preview", sprintsDatabaseId]].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
  });
}
