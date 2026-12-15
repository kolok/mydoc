"use client";
import { ImageIcon, Smile } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EmojiPicker, randomEmoji } from "@/components/common/emoji-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePageMutations, type PageDetail } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import { COVERS, coverStyle, randomCover } from "./covers";

export function PageHeader({
  detail,
  workspaceId,
  contentClass,
  onEnter,
}: {
  detail: PageDetail;
  workspaceId: string;
  contentClass: string;
  onEnter?: () => void;
}) {
  const { page, canEdit } = detail;
  const { update } = usePageMutations(workspaceId);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const patch = (p: Parameters<typeof update.mutate>[0]["patch"]) => update.mutate({ id: page.id, patch: p });

  return (
    <div className="group/header">
      {page.coverUrl && <Cover cover={page.coverUrl} canEdit={canEdit} onChange={(c) => patch({ coverUrl: c })} />}
      <div className={contentClass}>
        {page.icon && (
          <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
            <PopoverTrigger
              disabled={!canEdit}
              render={
                <button
                  type="button"
                  data-testid="page-icon"
                  className={cn(
                    "relative z-[1] flex size-[78px] items-center justify-center rounded-md text-[70px] leading-none notion-hover",
                    page.coverUrl ? "-mt-[42px]" : "mt-12",
                  )}
                />
              }
            >
              {page.icon}
            </PopoverTrigger>
            <PopoverContent className="w-auto p-2" align="start">
              <EmojiPicker
                onSelect={(e) => {
                  patch({ icon: e });
                  setEmojiOpen(false);
                }}
                onRemove={() => {
                  patch({ icon: null });
                  setEmojiOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        )}
        {canEdit && (
          <div
            className={cn(
              "flex h-7 items-center gap-1 text-sm text-faint opacity-0 transition-opacity group-hover/header:opacity-100",
              !page.icon && !page.coverUrl ? "mt-20" : "mt-2",
            )}
          >
            {!page.icon && (
              <button
                type="button"
                className="flex items-center gap-1 rounded px-1.5 py-1 notion-hover"
                onClick={() => patch({ icon: randomEmoji() })}
              >
                <Smile className="size-4" /> Ajouter une icône
              </button>
            )}
            {!page.coverUrl && (
              <button
                type="button"
                className="flex items-center gap-1 rounded px-1.5 py-1 notion-hover"
                onClick={() => patch({ coverUrl: randomCover() })}
              >
                <ImageIcon className="size-4" /> Ajouter une couverture
              </button>
            )}
          </div>
        )}
        <TitleInput
          key={page.id}
          value={page.title}
          editable={canEdit}
          onChange={(title) => patch({ title })}
          onEnter={onEnter}
        />
      </div>
    </div>
  );
}

function TitleInput({
  value,
  editable,
  onChange,
  onEnter,
}: {
  value: string;
  editable: boolean;
  onChange: (v: string) => void;
  onEnter?: () => void;
}) {
  const [local, setLocal] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setLocal(value);
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [local]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={local}
      readOnly={!editable}
      placeholder="Sans titre"
      data-testid="page-title"
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        clearTimeout(timer.current);
        if (local !== value) onChange(local);
      }}
      onChange={(e) => {
        const v = e.target.value.replace(/\n/g, "");
        setLocal(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(v), 400);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onEnter?.();
        }
      }}
      className="mt-1 mb-2 block w-full resize-none overflow-hidden bg-transparent text-[40px] leading-[1.2] font-bold tracking-tight outline-none placeholder:text-foreground/20"
    />
  );
}

function Cover({
  cover,
  canEdit,
  onChange,
}: {
  cover: string;
  canEdit: boolean;
  onChange: (c: string | null) => void;
}) {
  const [url, setUrl] = useState("");
  return (
    <div
      className="group/cover relative h-[30vh] max-h-[280px] min-h-[160px] w-full"
      style={coverStyle(cover)}
      data-testid="page-cover"
    >
      {canEdit && (
        <div className="absolute right-[max(96px,calc((100%-900px)/2))] bottom-3 flex gap-px overflow-hidden rounded-md bg-background/90 text-xs text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover/cover:opacity-100">
          <Popover>
            <PopoverTrigger render={<button type="button" className="px-2 py-1 notion-hover" />}>
              Changer de couverture
            </PopoverTrigger>
            <PopoverContent className="w-[420px]" align="end">
              <div className="text-xs font-medium text-muted-foreground">Couleurs et dégradés</div>
              <div className="grid grid-cols-7 gap-1.5">
                {Object.keys(COVERS).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onChange(k)}
                    className="h-10 rounded ring-primary hover:ring-2"
                    style={{ background: COVERS[k] }}
                  />
                ))}
              </div>
              <div className="text-xs font-medium text-muted-foreground">Lien vers une image</div>
              <form
                className="flex gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (url) onChange(url);
                }}
              >
                <input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://…"
                  className="h-7 flex-1 rounded border border-input bg-muted px-2 text-sm outline-none"
                />
                <button type="submit" className="rounded bg-primary px-2 text-sm text-primary-foreground">
                  OK
                </button>
              </form>
              <label className="cursor-pointer text-sm text-primary hover:underline">
                Importer une image…
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const body = new FormData();
                    body.append("file", file);
                    const res = await fetch("/api/upload", { method: "POST", body });
                    if (res.ok) onChange(((await res.json()) as { url: string }).url);
                  }}
                />
              </label>
            </PopoverContent>
          </Popover>
          <button type="button" className="px-2 py-1 notion-hover" onClick={() => onChange(null)}>
            Retirer
          </button>
        </div>
      )}
    </div>
  );
}
