import { notFound } from "next/navigation";
import { PageView } from "@/components/page/page-view";
import { ForbiddenError, requirePage } from "@/server/dal";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function PageRoute({ params }: PageProps<"/[workspaceId]/[pageId]">) {
  const { workspaceId, pageId } = await params;
  if (!UUID.test(pageId)) notFound();
  try {
    const { page } = await requirePage(pageId);
    if (page.workspaceId !== workspaceId) notFound();
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  return <PageView key={pageId} pageId={pageId} workspaceId={workspaceId} />;
}
