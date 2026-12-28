"use client";
import { BlockNoteSchema, defaultBlockSpecs, defaultInlineContentSpecs } from "@blocknote/core";
import { createReactBlockSpec, createReactInlineContentSpec } from "@blocknote/react";
import Link from "next/link";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { DatabaseView } from "@/components/database/database-view";
import { useShell } from "@/components/shell/shell-context";
import { useMembers, useSidebar } from "@/hooks/queries";
import { databaseProps, pageLinkProps } from "./block-props";

function usePageInfo(pageId: string) {
  const { workspaceId } = useShell();
  const { data } = useSidebar(workspaceId);
  return { workspaceId, page: data?.pages.find((p) => p.id === pageId) };
}

function PageLinkView({ pageId }: { pageId: string }) {
  const { workspaceId, page } = usePageInfo(pageId);
  if (!page) {
    return (
      <div className="flex h-7 items-center px-0.5 text-sm text-muted-foreground line-through">
        Page deleted or inaccessible
      </div>
    );
  }
  return (
    <Link
      href={`/${workspaceId}/${pageId}`}
      contentEditable={false}
      data-testid="page-link-block"
      className="flex h-[30px] w-full items-center gap-1.5 rounded px-0.5 ui-hover"
    >
      <PageIcon icon={page.icon} kind={page.kind} size={19} />
      <span className="border-b border-foreground/20 font-medium leading-tight">{pageTitle(page.title)}</span>
    </Link>
  );
}

export const PageLinkBlock = createReactBlockSpec(
  { type: "pageLink", propSchema: pageLinkProps, content: "none" },
  { render: ({ block }) => <PageLinkView pageId={block.props.pageId} /> },
);

export const DatabaseBlock = createReactBlockSpec(
  { type: "database", propSchema: databaseProps, content: "none" },
  {
    render: ({ block }) => (
      <div contentEditable={false} className="w-full" data-testid="inline-database">
        <DatabaseView databaseId={block.props.databaseId} inline />
      </div>
    ),
  },
);

function MentionView({ pageId }: { pageId: string }) {
  const { workspaceId, page } = usePageInfo(pageId);
  return (
    <Link
      href={`/${workspaceId}/${pageId}`}
      contentEditable={false}
      className="inline-flex items-baseline gap-0.5 rounded px-0.5 align-baseline ui-hover"
      data-testid="mention"
    >
      <PageIcon icon={page?.icon} kind={page?.kind} size={15} className="self-center" />
      <span className="border-b border-foreground/20 font-medium">
        {page ? pageTitle(page.title) : "Page unavailable"}
      </span>
    </Link>
  );
}

export const Mention = createReactInlineContentSpec(
  { type: "mention", propSchema: { pageId: { default: "" } }, content: "none" },
  { render: (props) => <MentionView pageId={props.inlineContent.props.pageId} /> },
);

function UserMentionView({ userId }: { userId: string }) {
  const { workspaceId } = useShell();
  const { data } = useMembers(workspaceId);
  const member = data?.members.find((m) => m.id === userId);
  const label = member?.name ?? (data ? "Former member" : "…");
  return (
    <span
      contentEditable={false}
      title={member?.email}
      className="rounded px-0.5 font-medium text-muted-foreground"
      data-testid="user-mention"
      data-user-id={userId}
    >
      @{label}
    </span>
  );
}

/** Mention of a workspace member (`@Name`). */
export const UserMention = createReactInlineContentSpec(
  { type: "userMention", propSchema: { userId: { default: "" } }, content: "none" },
  { render: (props) => <UserMentionView userId={props.inlineContent.props.userId} /> },
);

export const schema = BlockNoteSchema.create({
  blockSpecs: { ...defaultBlockSpecs, pageLink: PageLinkBlock(), database: DatabaseBlock() },
  inlineContentSpecs: { ...defaultInlineContentSpecs, mention: Mention, userMention: UserMention },
});

export type MyEditor = typeof schema.BlockNoteEditor;
