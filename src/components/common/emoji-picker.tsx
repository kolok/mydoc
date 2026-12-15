"use client";
import { EmojiPicker as Frimousse } from "frimousse";

const RANDOM = ["📄", "📝", "📚", "🚀", "💡", "🎯", "📌", "🗂️", "🧭", "🌱", "🔥", "✅", "📊", "🧪", "🏠", "🎨"];
export const randomEmoji = () => RANDOM[Math.floor(Math.random() * RANDOM.length)];

export function EmojiPicker({ onSelect, onRemove }: { onSelect: (emoji: string) => void; onRemove?: () => void }) {
  return (
    <div className="w-[352px]">
      <div className="flex items-center justify-between border-b px-2 pb-1.5 text-sm">
        <span className="px-1 font-medium">Emoji</span>
        <div className="flex gap-1">
          <button
            type="button"
            className="notion-hover rounded px-1.5 py-0.5 text-muted-foreground"
            onClick={() => onSelect(randomEmoji())}
          >
            Aléatoire
          </button>
          {onRemove && (
            <button
              type="button"
              className="notion-hover rounded px-1.5 py-0.5 text-muted-foreground"
              onClick={onRemove}
            >
              Retirer
            </button>
          )}
        </div>
      </div>
      <Frimousse.Root
        className="isolate flex h-[320px] w-full flex-col"
        locale="fr"
        columns={12}
        onEmojiSelect={(e) => onSelect(e.emoji)}
      >
        <Frimousse.Search
          placeholder="Filtrer…"
          className="z-10 mx-2 mt-2 h-7 appearance-none rounded-md border border-input bg-muted px-2 text-sm outline-none"
        />
        <Frimousse.Viewport className="relative flex-1 outline-hidden">
          <Frimousse.Loading className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            Chargement…
          </Frimousse.Loading>
          <Frimousse.Empty className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            Aucun emoji
          </Frimousse.Empty>
          <Frimousse.List
            className="select-none pb-1.5"
            components={{
              CategoryHeader: ({ category, ...props }) => (
                <div className="bg-popover px-3 pt-3 pb-1.5 text-xs font-medium text-muted-foreground" {...props}>
                  {category.label}
                </div>
              ),
              Row: ({ children, ...props }) => (
                <div className="scroll-my-1.5 px-1.5" {...props}>
                  {children}
                </div>
              ),
              Emoji: ({ emoji, ...props }) => (
                <button
                  className="flex size-7 items-center justify-center rounded-md text-xl data-[active]:bg-accent"
                  {...props}
                >
                  {emoji.emoji}
                </button>
              ),
            }}
          />
        </Frimousse.Viewport>
      </Frimousse.Root>
    </div>
  );
}
