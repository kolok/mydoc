import type { Metadata } from "next";
import { MarketplaceView } from "@/components/marketplace/marketplace-view";

export const metadata: Metadata = { title: "Marketplace" };

/** Access is checked by the workspace layout, and again by each server action. */
export default async function MarketplaceRoute({ params }: PageProps<"/[workspaceId]/marketplace">) {
  const { workspaceId } = await params;
  return <MarketplaceView workspaceId={workspaceId} />;
}
