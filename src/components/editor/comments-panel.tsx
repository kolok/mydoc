"use client";
import { CommentsExtension, type ThreadData } from "@blocknote/core/comments";
import {
  getReferenceText,
  Thread,
  useBlockNoteEditor,
  useExtension,
  useExtensionState,
  useThreads,
} from "@blocknote/react";
import { MessageSquare, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FocusEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { isPageThread, PAGE_THREAD_METADATA } from "./comments";

type Filter = "open" | "resolved";

/** Number of unresolved threads, reported to the top bar badge. */
export function useOpenThreadCount() {
  const threads = useThreads();
  let n = 0;
  threads.forEach((t) => {
    if (!t.resolved && !t.deletedAt) n++;
  });
  return n;
}

/** Reports the open-thread count to the parent (rendered inside BlockNoteView for editor context). */
export function OpenThreadCountReporter({ onChange }: { onChange?: (n: number) => void }) {
  const count = useOpenThreadCount();
  useEffect(() => onChange?.(count), [count, onChange]);
  return null;
}

/**
 * Notion-like comments panel: page-level discussion + every inline thread, in document order.
 * Rendered as a child of BlockNoteView (it needs the editor context and theme), fixed on the right.
 */
export function CommentsPanel({ canComment, onClose }: { canComment: boolean; onClose: () => void }) {
  const editor = useBlockNoteEditor();
  const comments = useExtension(CommentsExtension);
  const { selectedThreadId, threadPositions } = useExtensionState(CommentsExtension);
  const threads = useThreads();
  const [filter, setFilter] = useState<Filter>("open");

  const items = useMemo(() => {
    const list: { thread: ThreadData; referenceText?: string; orphaned: boolean; order: number }[] = [];
    threads.forEach((thread) => {
      if (thread.deletedAt || thread.resolved !== (filter === "resolved")) return;
      if (isPageThread(thread)) {
        list.push({ thread, orphaned: false, order: -1 });
        return;
      }
      const pos = threadPositions.get(thread.id);
      list.push({
        thread,
        referenceText: getReferenceText(editor, pos),
        orphaned: !pos,
        order: pos?.from ?? Number.MAX_SAFE_INTEGER,
      });
    });
    return list.sort((a, b) => a.order - b.order || a.thread.createdAt.getTime() - b.thread.createdAt.getTime());
  }, [threads, threadPositions, filter, editor]);

  const onThreadFocus = useCallback(
    (threadId: string) => (e: FocusEvent) => {
      if ((e.target as HTMLElement).closest(".bn-action-toolbar")) return;
      if (selectedThreadId !== threadId) comments.selectThread(threadId);
    },
    [comments, selectedThreadId],
  );
  const onThreadBlur = useCallback(
    (e: FocusEvent) => {
      const next = e.relatedTarget as HTMLElement | null;
      if (!next || next.closest(".bn-action-toolbar")) return;
      if (next.closest(".bn-thread")?.contains(e.target as Node)) return;
      comments.selectThread(undefined);
    },
    [comments],
  );

  return (
    <aside
      data-testid="comments-panel"
      className="fixed top-11 right-0 bottom-0 z-30 flex w-[360px] flex-col border-l bg-background text-sm"
    >
      <div className="flex items-center gap-1 px-3 pt-2 pb-1">
        <span className="flex-1 px-1 font-medium">Comments</span>
        <button
          type="button"
          aria-label="Close comments"
          onClick={onClose}
          className="flex size-7 items-center justify-center rounded-md notion-hover"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="flex gap-1 border-b px-3 pb-2" role="tablist">
        {(["open", "resolved"] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            data-testid={`comments-filter-${f}`}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-md px-2 py-1 capitalize notion-hover",
              filter === f ? "bg-accent font-medium" : "text-muted-foreground",
            )}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-3">
        {canComment && filter === "open" && <PageCommentComposer />}
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <MessageSquare className="size-6" />
            {filter === "open" ? "No open comments" : "No resolved comments"}
          </div>
        ) : (
          // BlockNote threads default to min-width: 350px (sized for floating cards): fit the panel instead.
          <div className="bn-threads-sidebar flex flex-col gap-2 [&_.bn-thread]:min-w-0!" data-testid="comment-threads">
            {items.map(({ thread, referenceText, orphaned }) => (
              <div key={thread.id} data-testid="comment-thread" data-thread-id={thread.id}>
                <Thread
                  thread={thread}
                  selected={thread.id === selectedThreadId}
                  orphaned={orphaned}
                  referenceText={referenceText}
                  maxCommentsBeforeCollapse={5}
                  onFocus={onThreadFocus(thread.id)}
                  onBlur={onThreadBlur}
                  tabIndex={0}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

/** Composer for page-level comments (not anchored to a text selection). */
function PageCommentComposer() {
  const comments = useExtension(CommentsExtension);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      await comments.threadStore.createThread({
        initialComment: {
          body: value.split("\n").map((line) => ({ type: "paragraph", content: line })),
        },
        metadata: PAGE_THREAD_METADATA,
      });
      setText("");
    } catch {
      toast.error("Could not add comment");
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="mb-3 flex flex-col gap-2">
      <Textarea
        data-testid="page-comment-input"
        placeholder="Comment on this page…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        className="min-h-10 resize-none"
      />
      {text.trim() && (
        <div className="flex justify-end">
          <Button size="sm" data-testid="page-comment-submit" disabled={busy} onClick={() => void submit()}>
            Comment
          </Button>
        </div>
      )}
    </div>
  );
}
