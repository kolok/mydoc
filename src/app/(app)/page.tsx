import { redirect } from "next/navigation";
import { bootstrapUser } from "@/lib/workspace/bootstrap";
import { requireUser } from "@/server/dal";
import { getHomeTarget } from "@/server/actions/pages";

export default async function Home() {
  const user = await requireUser();
  let target = await getHomeTarget();
  if (!target) {
    await bootstrapUser({ id: user.id, name: user.name, email: user.email });
    target = await getHomeTarget();
  }
  if (!target) redirect("/login");
  redirect(target.pageId ? `/${target.workspaceId}/${target.pageId}` : `/${target.workspaceId}`);
}
