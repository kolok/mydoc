import type { WorkspaceRole } from "./db/schema";

export type Access = "read" | "edit" | "admin";

const LEVEL: Record<WorkspaceRole, number> = { viewer: 1, editor: 2, owner: 3 };
const REQUIRED: Record<Access, number> = { read: 1, edit: 2, admin: 3 };

export function roleAllows(role: WorkspaceRole | null | undefined, access: Access): boolean {
  if (!role) return false;
  return LEVEL[role] >= REQUIRED[access];
}
