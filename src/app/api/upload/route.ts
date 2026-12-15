import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const MAX = 10 * 1024 * 1024;
const ALLOWED = /^(image\/(png|jpe?g|gif|webp|svg\+xml)|application\/pdf|video\/(mp4|webm)|audio\/(mpeg|wav|ogg))$/;

/** Stockage local (dev). Remplacer par S3/objet en production via la même interface. */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Fichier manquant" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Fichier trop volumineux (10 Mo max)" }, { status: 413 });
  if (!ALLOWED.test(file.type)) return NextResponse.json({ error: "Type de fichier non autorisé" }, { status: 415 });
  const ext = path
    .extname(file.name)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, "")
    .slice(0, 8);
  const name = `${nanoid(16)}${ext}`;
  const dir = path.join(process.cwd(), "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${name}` });
}
