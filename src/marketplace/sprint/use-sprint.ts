"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { orRefused } from "@/lib/refusal";
import { previewSprintChange, setCurrentSprint, setSprintState } from "./actions";

/** Recomputed each time the dialog opens. */
export function useSprintPreview(sprintsDatabaseId: string) {
  return useQuery({
    queryKey: ["sprint-preview", sprintsDatabaseId],
    queryFn: () => previewSprintChange(sprintsDatabaseId),
    staleTime: 0,
    gcTime: 0,
  });
}

function useSprintMutation<V, R>(sprintsDatabaseId: string, mutationFn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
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

export function useSetCurrentSprint(sprintsDatabaseId: string) {
  return useSprintMutation(sprintsDatabaseId, (v: { nextId: string; currentId: string | null }) =>
    orRefused(setCurrentSprint(sprintsDatabaseId, v.nextId, v.currentId)),
  );
}

export function useSetSprintState(sprintsDatabaseId: string) {
  return useSprintMutation(
    sprintsDatabaseId,
    (v: { sprintId: string; state: "planned" | "closed"; expected: string }) =>
      orRefused(setSprintState(sprintsDatabaseId, v.sprintId, v.state, v.expected)),
  );
}
