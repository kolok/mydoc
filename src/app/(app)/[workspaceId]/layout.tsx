import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { ForbiddenError, requireWorkspace } from "@/server/dal";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function WorkspaceLayout({ children, params }: LayoutProps<"/[workspaceId]">) {
  const { workspaceId } = await params;
  if (!UUID.test(workspaceId)) notFound();
  try {
    await requireWorkspace(workspaceId);
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  return <AppShell workspaceId={workspaceId}>{children}</AppShell>;
}
