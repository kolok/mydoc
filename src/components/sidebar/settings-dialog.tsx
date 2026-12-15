"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useShell } from "@/components/shell/shell-context";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { qk, useSidebar } from "@/hooks/queries";
import {
  cancelInvite,
  getMembers,
  inviteMember,
  removeMember,
  updateMemberRole,
  updateWorkspace,
} from "@/server/actions/workspaces";

const ROLES = { owner: "Propriétaire", editor: "Éditeur", viewer: "Lecteur" } as const;
type Role = keyof typeof ROLES;

export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { workspaceId } = useShell();
  const qc = useQueryClient();
  const { data: sidebar } = useSidebar(workspaceId);
  const ws = sidebar?.workspaces.find((w) => w.id === workspaceId);
  const isAdmin = sidebar?.role === "owner";
  const { data } = useQuery({
    queryKey: qk.members(workspaceId),
    queryFn: () => getMembers(workspaceId),
    enabled: open,
  });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("editor");
  const refresh = () => qc.invalidateQueries({ queryKey: qk.members(workspaceId) });
  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "Erreur");

  const invite = useMutation({
    mutationFn: () => inviteMember(workspaceId, email, role),
    onSuccess: (r) => {
      toast(r.added ? "Membre ajouté" : "Invitation enregistrée : elle sera acceptée à l'inscription");
      setEmail("");
      refresh();
    },
    onError,
  });
  const changeRole = useMutation({
    mutationFn: (v: { userId: string; role: Role }) => updateMemberRole(workspaceId, v.userId, v.role),
    onSettled: refresh,
    onError,
  });
  const remove = useMutation({
    mutationFn: (userId: string) => removeMember(workspaceId, userId),
    onSettled: refresh,
    onError,
  });
  const cancel = useMutation({ mutationFn: cancelInvite, onSettled: refresh, onError });
  const rename = useMutation({
    mutationFn: (patch: { name?: string; icon?: string }) => updateWorkspace(workspaceId, patch),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.sidebar(workspaceId) }),
    onError,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl sm:max-w-2xl">
        <DialogTitle>Paramètres de l&apos;espace de travail</DialogTitle>
        <section className="space-y-2">
          <h3 className="border-b pb-1 text-sm font-medium">Espace</h3>
          <div className="flex gap-2">
            <input
              defaultValue={ws?.icon ?? ""}
              disabled={!isAdmin}
              maxLength={4}
              className="h-8 w-12 rounded-md border border-input bg-muted text-center"
              onBlur={(e) => e.target.value !== ws?.icon && rename.mutate({ icon: e.target.value })}
            />
            <input
              key={ws?.name}
              defaultValue={ws?.name ?? ""}
              disabled={!isAdmin}
              className="h-8 flex-1 rounded-md border border-input bg-muted px-2 text-sm"
              onBlur={(e) => e.target.value && e.target.value !== ws?.name && rename.mutate({ name: e.target.value })}
            />
          </div>
        </section>
        <section className="space-y-2">
          <h3 className="border-b pb-1 text-sm font-medium">Membres</h3>
          {isAdmin && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                invite.mutate();
              }}
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-mail à inviter"
                className="h-8 flex-1 rounded-md border border-input bg-muted px-2 text-sm"
              />
              <RoleSelect value={role} onChange={setRole} />
              <button type="submit" className="h-8 rounded-md bg-primary px-3 text-sm text-primary-foreground">
                Inviter
              </button>
            </form>
          )}
          <div className="divide-y">
            {data?.members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 py-2">
                <div className="flex size-7 items-center justify-center rounded-full bg-secondary text-xs font-medium">
                  {m.name[0]?.toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{m.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{m.email}</div>
                </div>
                {isAdmin && m.id !== sidebar?.user.id ? (
                  <>
                    <RoleSelect value={m.role} onChange={(r) => changeRole.mutate({ userId: m.id, role: r })} />
                    <button
                      type="button"
                      onClick={() => remove.mutate(m.id)}
                      className="rounded p-1 notion-hover"
                      title="Retirer"
                    >
                      <X className="size-4" />
                    </button>
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">{ROLES[m.role]}</span>
                )}
              </div>
            ))}
            {data?.invites.map((i) => (
              <div key={i.id} className="flex items-center gap-3 py-2 text-muted-foreground">
                <div className="flex size-7 items-center justify-center rounded-full border border-dashed text-xs">
                  ?
                </div>
                <div className="flex-1 truncate text-sm">{i.email} — invitation en attente</div>
                <span className="text-xs">{ROLES[i.role]}</span>
                {isAdmin && (
                  <button type="button" onClick={() => cancel.mutate(i.id)} className="rounded p-1 notion-hover">
                    <X className="size-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}

function RoleSelect({ value, onChange }: { value: Role; onChange: (r: Role) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as Role)}
      className="h-8 rounded-md border border-input bg-background px-2 text-sm"
    >
      {Object.entries(ROLES).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
