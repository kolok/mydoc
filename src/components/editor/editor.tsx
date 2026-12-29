"use client";
import "@blocknote/core/style.css";
import "@blocknote/mantine/style.css";
import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from "@blocknote/core";
import { CommentsExtension } from "@blocknote/core/comments";
import { en } from "@blocknote/core/locales";
import { CollaborationExtension } from "@blocknote/core/yjs";
import { BlockNoteView } from "@blocknote/mantine";
import {
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useCreateBlockNote,
  type DefaultReactSuggestionItem,
} from "@blocknote/react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, Table2 } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useMemo } from "react";
import { toast } from "sonner";
import type * as Y from "yjs";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { membersQuery, qk, useSidebar } from "@/hooks/queries";
import { colorForUser, useCollabProvider } from "@/lib/collab/client";
import { FRAGMENT_NAME } from "@/lib/collab/plaintext";
import { featureUI } from "@/marketplace/registry.client";
import { createPage } from "@/server/actions/pages";
import { searchMentions } from "@/lib/mentions";
import { schema, type MyEditor } from "./blocks";
import { createThreadStore, initialsAvatar, toCommentUsers } from "./comments";
import { CommentsPanel, OpenThreadCountReporter } from "./comments-panel";

export interface EditorProps {
  pageId: string;
  workspaceId: string;
  editable: boolean;
  /** Can add / reply to / resolve comments (workspace editors and owners). */
  canComment: boolean;
  user: { id: string; name: string };
  onProvider?: (p: HocuspocusProvider | null) => void;
  commentsOpen?: boolean;
  onCommentsOpenChange?: (open: boolean) => void;
  onOpenThreadCount?: (n: number) => void;
}

async function uploadFile(file: File) {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body });
  if (!res.ok) throw new Error("File upload failed");
  const { url } = (await res.json()) as { url: string };
  return url;
}

export default function Editor(props: EditorProps) {
  const { doc, provider, synced } = useCollabProvider(props.pageId);
  const { onProvider } = props;
  useEffect(() => {
    onProvider?.(provider ?? null);
  }, [provider, onProvider]);
  if (!doc || !provider) return <EditorSkeleton />;
  return (
    <div className="relative" data-testid="editor" data-synced={synced ? "true" : "false"}>
      <EditorInner key={props.pageId} {...props} doc={doc} provider={provider} />
    </div>
  );
}

function PersonAvatar({ id, name, image }: { id: string; name: string; image: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element -- tiny avatar, possibly a data: URI
  return <img src={image || initialsAvatar(name, id)} alt="" className="size-[18px] rounded-full object-cover" />;
}

function EditorSkeleton() {
  return (
    <div className="space-y-3 py-1">
      <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
    </div>
  );
}

function EditorInner({
  pageId,
  workspaceId,
  editable,
  canComment,
  user,
  doc,
  provider,
  commentsOpen,
  onCommentsOpenChange,
  onOpenThreadCount,
}: EditorProps & { doc: Y.Doc; provider: HocuspocusProvider }) {
  const { resolvedTheme } = useTheme();
  const qc = useQueryClient();
  const { data: sidebar } = useSidebar(workspaceId);
  const threadStore = useMemo(() => createThreadStore(doc, user.id, canComment), [doc, user.id, canComment]);

  const editor = useCreateBlockNote(
    {
      schema,
      dictionary: {
        ...en,
        placeholders: { ...en.placeholders, default: "Write something, or type '/' for commands…" },
      },
      uploadFile,
      extensions: [
        CollaborationExtension({
          fragment: doc.getXmlFragment(FRAGMENT_NAME),
          user: { name: user.name, color: colorForUser(user.id) },
          provider: { awareness: provider.awareness ?? undefined },
        }),
        CommentsExtension({
          threadStore,
          resolveUsers: async (ids) => {
            const { members } = await qc.fetchQuery(membersQuery(workspaceId));
            return toCommentUsers(ids, members);
          },
        }),
      ],
    },
    [doc, provider, threadStore],
  ) as MyEditor;

  const customItems = (e: MyEditor): DefaultReactSuggestionItem[] => [
    {
      title: "Page",
      subtext: "Embed a sub-page in this page",
      aliases: ["page", "sous-page", "subpage"],
      group: "Pages",
      icon: <FileText size={18} />,
      onItemClick: async () => {
        const p = await createPage({ workspaceId, parentId: pageId });
        insertOrUpdateBlockForSlashMenu(e, { type: "pageLink", props: { pageId: p.id } });
        qc.invalidateQueries({ queryKey: qk.sidebar(workspaceId) });
      },
    },
    {
      title: "Embedded database",
      subtext: "Table, Kanban board, calendar…",
      aliases: ["database", "base", "table", "bdd", "db", "kanban"],
      group: "Pages",
      icon: <Table2 size={18} />,
      onItemClick: async () => {
        const p = await createPage({ workspaceId, parentId: pageId, kind: "database", title: "" });
        insertOrUpdateBlockForSlashMenu(e, { type: "database", props: { databaseId: p.id } });
        qc.invalidateQueries({ queryKey: qk.sidebar(workspaceId) });
      },
    },
    ...(sidebar?.enabledFeatures ?? [])
      .flatMap((key) => featureUI[key]?.slashItems ?? [])
      .map(({ create, ...item }) => ({
        ...item,
        group: "Features",
        onItemClick: async () => {
          try {
            const [first, ...others] = (await create(pageId)).map((databaseId) => ({
              type: "database" as const,
              props: { databaseId },
            }));
            const inserted = insertOrUpdateBlockForSlashMenu(e, first);
            if (others.length) e.insertBlocks(others, inserted, "after");
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "An error occurred");
          }
          qc.invalidateQueries({ queryKey: qk.sidebar(workspaceId) });
        },
      })),
  ];

  /** `@` menu: workspace people then pages, each in its own section. */
  const mentionItems = async (query: string): Promise<DefaultReactSuggestionItem[]> => {
    const { members } = await qc.fetchQuery(membersQuery(workspaceId)).catch(() => ({ members: [] }));
    const found = searchMentions(query, {
      people: members.map((m) => ({ ...m, email: m.email ?? "" })),
      pages: sidebar?.pages ?? [],
      currentPageId: pageId,
    });
    return [
      ...found.people.map((m) => ({
        title: m.id === user.id ? `${m.name} (you)` : m.name,
        subtext: m.email,
        group: "People",
        icon: <PersonAvatar id={m.id} name={m.name} image={m.image} />,
        onItemClick: () => {
          editor.insertInlineContent([{ type: "userMention", props: { userId: m.id } }, " "]);
        },
      })),
      ...found.pages.map((p) => ({
        title: pageTitle(p.title),
        group: "Pages",
        icon: <PageIcon icon={p.icon} kind={p.kind} size={18} />,
        onItemClick: () => {
          editor.insertInlineContent([{ type: "mention", props: { pageId: p.id } }, " "]);
        },
      })),
    ];
  };

  return (
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      slashMenu={false}
      className="doc-editor -mx-[54px]"
    >
      <SuggestionMenuController
        triggerCharacter="/"
        getItems={async (query) =>
          filterSuggestionItems([...getDefaultReactSlashMenuItems(editor), ...customItems(editor)], query)
        }
      />
      <SuggestionMenuController triggerCharacter="@" getItems={mentionItems} />
      <OpenThreadCountReporter onChange={onOpenThreadCount} />
      {commentsOpen && <CommentsPanel canComment={canComment} onClose={() => onCommentsOpenChange?.(false)} />}
    </BlockNoteView>
  );
}
