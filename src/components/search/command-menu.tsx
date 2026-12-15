"use client";
import { useQuery } from "@tanstack/react-query";
import { FilePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { useShell } from "@/components/shell/shell-context";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { usePageMutations } from "@/hooks/queries";
import { searchPages } from "@/server/actions/pages";

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Met en évidence les extraits renvoyés par ts_headline (<<…>>). */
function Snippet({ text }: { text: string }) {
  const parts = text.split(/(<<.*?>>)/g);
  return (
    <span className="line-clamp-1 text-xs text-muted-foreground">
      {parts.map((p, i) =>
        p.startsWith("<<") ? (
          <mark key={i} className="bg-transparent font-medium text-foreground">
            {p.slice(2, -2)}
          </mark>
        ) : (
          p
        ),
      )}
    </span>
  );
}

export function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { workspaceId } = useShell();
  const router = useRouter();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 150);
  const { create } = usePageMutations(workspaceId);
  const { data = [], isFetching } = useQuery({
    queryKey: ["search", workspaceId, dq],
    queryFn: () => searchPages(workspaceId, dq),
    enabled: open,
  });

  const go = (id: string) => {
    onOpenChange(false);
    setQ("");
    router.push(`/${workspaceId}/${id}`);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Rechercher" className="sm:max-w-xl">
      <Command shouldFilter={false}>
        <CommandInput
          value={q}
          onValueChange={setQ}
          placeholder="Rechercher ou aller à une page…"
          data-testid="search-input"
        />
        <CommandList className="max-h-[420px]">
          <CommandEmpty>{isFetching ? "Recherche…" : "Aucun résultat"}</CommandEmpty>
          {data.length > 0 && (
            <CommandGroup heading={dq ? "Meilleurs résultats" : "Récents"}>
              {data.map((p) => (
                <CommandItem key={p.id} value={p.id} onSelect={() => go(p.id)} data-testid="search-result">
                  <PageIcon icon={p.icon} kind={p.kind} size={18} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{pageTitle(p.title)}</div>
                    {p.snippet && <Snippet text={p.snippet} />}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading="Actions">
            <CommandItem
              value="__new"
              onSelect={() => {
                onOpenChange(false);
                create.mutate({ workspaceId, title: q || undefined });
                setQ("");
              }}
            >
              <FilePlus className="size-4" />
              {q ? `Nouvelle page « ${q} »` : "Nouvelle page"}
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
