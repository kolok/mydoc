"use client";
import "@blocknote/core/style.css";
import "@blocknote/mantine/style.css";
import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from "@blocknote/core";
import { fr } from "@blocknote/core/locales";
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
import { useEffect } from "react";
import type * as Y from "yjs";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { qk, useSidebar } from "@/hooks/queries";
import { colorForUser, useCollabProvider } from "@/lib/collab/client";
import { FRAGMENT_NAME } from "@/lib/collab/plaintext";
import { createPage } from "@/server/actions/pages";
import { schema, type MyEditor } from "./blocks";

export interface EditorProps {
  pageId: string;
  workspaceId: string;
  editable: boolean;
  user: { id: string; name: string };
  onProvider?: (p: HocuspocusProvider | null) => void;
}

async function uploadFile(file: File) {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body });
  if (!res.ok) throw new Error("Échec de l'envoi du fichier");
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
  user,
  doc,
  provider,
}: EditorProps & { doc: Y.Doc; provider: HocuspocusProvider }) {
  const { resolvedTheme } = useTheme();
  const qc = useQueryClient();
  const { data: sidebar } = useSidebar(workspaceId);

  const editor = useCreateBlockNote(
    {
      schema,
      dictionary: {
        ...fr,
        placeholders: { ...fr.placeholders, default: "Écrivez quelque chose, ou tapez « / » pour les commandes…" },
      },
      uploadFile,
      extensions: [
        CollaborationExtension({
          fragment: doc.getXmlFragment(FRAGMENT_NAME),
          user: { name: user.name, color: colorForUser(user.id) },
          provider: { awareness: provider.awareness ?? undefined },
        }),
      ],
    },
    [doc, provider],
  ) as MyEditor;

  const customItems = (e: MyEditor): DefaultReactSuggestionItem[] => [
    {
      title: "Page",
      subtext: "Intégrer une sous-page dans cette page",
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
      title: "Base de données intégrée",
      subtext: "Tableau, tableau Kanban, calendrier…",
      aliases: ["database", "base", "table", "bdd", "db", "kanban"],
      group: "Pages",
      icon: <Table2 size={18} />,
      onItemClick: async () => {
        const p = await createPage({ workspaceId, parentId: pageId, kind: "database", title: "" });
        insertOrUpdateBlockForSlashMenu(e, { type: "database", props: { databaseId: p.id } });
        qc.invalidateQueries({ queryKey: qk.sidebar(workspaceId) });
      },
    },
  ];

  const mentionItems = (query: string): DefaultReactSuggestionItem[] =>
    (sidebar?.pages ?? [])
      .filter((p) => p.id !== pageId && pageTitle(p.title).toLowerCase().includes(query.toLowerCase()))
      .slice(0, 10)
      .map((p) => ({
        title: pageTitle(p.title),
        icon: <PageIcon icon={p.icon} kind={p.kind} size={18} />,
        onItemClick: () => {
          editor.insertInlineContent([{ type: "mention", props: { pageId: p.id } }, " "]);
        },
      }));

  return (
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      slashMenu={false}
      className="notion-editor -mx-[54px]"
    >
      <SuggestionMenuController
        triggerCharacter="/"
        getItems={async (query) =>
          filterSuggestionItems([...getDefaultReactSlashMenuItems(editor), ...customItems(editor)], query)
        }
      />
      <SuggestionMenuController triggerCharacter="@" getItems={async (query) => mentionItems(query)} />
    </BlockNoteView>
  );
}
