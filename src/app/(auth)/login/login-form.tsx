"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { signIn, signUp } from "@/lib/auth/client";

export function LoginForm({ proconnect, password }: { proconnect: boolean; password: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res =
      mode === "signin"
        ? await signIn.email({ email: form.email, password: form.password })
        : await signUp.email({ email: form.email, password: form.password, name: form.name || form.email });
    setLoading(false);
    if (res.error) {
      toast.error(res.error.message ?? "Échec de la connexion");
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {proconnect && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => signIn.social({ provider: "proconnect", callbackURL: next })}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-md bg-[#000091] px-4 text-[15px] font-medium text-white transition hover:bg-[#1212ff]"
          >
            <ProConnectLogo />
            <span>
              S&apos;identifier avec <strong>ProConnect</strong>
            </span>
          </button>
          <a
            href="https://www.proconnect.gouv.fr/"
            target="_blank"
            rel="noreferrer"
            className="block text-center text-xs text-[#000091] underline-offset-2 hover:underline"
          >
            Qu&apos;est-ce que ProConnect ?
          </a>
        </div>
      )}
      {proconnect && password && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <div className="h-px flex-1 bg-border" /> ou <div className="h-px flex-1 bg-border" />
        </div>
      )}
      {password && (
        <form onSubmit={submit} className="space-y-2">
          {mode === "signup" && (
            <Field label="Nom" value={form.name} onChange={(v) => setForm({ ...form, name: v })} autoComplete="name" />
          )}
          <Field
            label="Email"
            type="email"
            value={form.email}
            onChange={(v) => setForm({ ...form, email: v })}
            autoComplete="email"
          />
          <Field
            label="Mot de passe"
            type="password"
            value={form.password}
            onChange={(v) => setForm({ ...form, password: v })}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
          />
          <button
            type="submit"
            disabled={loading}
            className="mt-2 h-9 w-full rounded-md bg-primary text-sm font-medium text-primary-foreground transition hover:bg-[#0077d4] disabled:opacity-60"
          >
            {mode === "signin" ? "Continuer" : "Créer un compte"}
          </button>
          <p className="pt-2 text-center text-xs text-muted-foreground">
            {mode === "signin" ? "Pas encore de compte ? " : "Déjà inscrit ? "}
            <button
              type="button"
              className="text-foreground underline underline-offset-2"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            >
              {mode === "signin" ? "S'inscrire" : "Se connecter"}
            </button>
          </p>
        </form>
      )}
    </div>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted-foreground">{props.label}</span>
      <input
        type={props.type ?? "text"}
        value={props.value}
        required
        autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value)}
        className="h-9 w-full rounded-md border border-input bg-[rgba(242,241,238,0.6)] px-2.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30 dark:bg-white/5"
      />
    </label>
  );
}

function ProConnectLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="2" y="2" width="20" height="20" rx="4" fill="white" />
      <path d="M8 7h5.5a3.5 3.5 0 010 7H10v3H8V7zm2 2v3h3.5a1.5 1.5 0 000-3H10z" fill="#000091" />
    </svg>
  );
}
