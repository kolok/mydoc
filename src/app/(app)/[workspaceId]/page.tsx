import { EmptyWorkspace } from "@/components/page/empty-workspace";

export default async function WorkspaceHome({ params }: PageProps<"/[workspaceId]">) {
  const { workspaceId } = await params;
  return <EmptyWorkspace workspaceId={workspaceId} />;
}
