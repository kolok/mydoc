import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  // Lit la configuration à l'exécution (ProConnect activé ou non), pas au build.
  await connection();
  const proconnect = Boolean(process.env.PROCONNECT_CLIENT_ID);
  const password = process.env.ENABLE_PASSWORD_AUTH !== "false";
  return (
    <main className="flex min-h-full items-center justify-center bg-background px-4">
      <div className="w-full max-w-[320px] py-24">
        <div className="mb-6 text-center">
          <div className="mb-4 text-5xl">📓</div>
          <h1 className="text-2xl font-semibold tracking-tight">Bienvenue sur mydoc</h1>
          <p className="mt-1 text-sm text-muted-foreground">Connectez-vous à votre espace de travail</p>
        </div>
        <Suspense>
          <LoginForm proconnect={proconnect} password={password} />
        </Suspense>
      </div>
    </main>
  );
}
