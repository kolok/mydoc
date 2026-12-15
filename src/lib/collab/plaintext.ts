import * as Y from "yjs";

export const FRAGMENT_NAME = "document-store";

/** Extrait le texte brut d'un document BlockNote (Y.XmlFragment) pour l'indexation plein texte. */
export function yDocToPlaintext(doc: Y.Doc, fragmentName = FRAGMENT_NAME): string {
  const fragment = doc.getXmlFragment(fragmentName);
  const lines: string[] = [];
  const walk = (node: Y.XmlElement | Y.XmlText | Y.XmlFragment) => {
    if (node instanceof Y.XmlText) {
      const t = node.toString().replace(/<[^>]+>/g, "");
      if (t) lines.push(t);
      return;
    }
    for (const child of node.toArray()) {
      if (child instanceof Y.XmlElement || child instanceof Y.XmlText) walk(child);
    }
  };
  walk(fragment);
  return lines.join("\n").slice(0, 200_000);
}

export const documentNameForPage = (pageId: string) => `page:${pageId}`;

export function pageIdFromDocumentName(name: string): string | null {
  const m = /^page:([0-9a-f-]{36})$/i.exec(name);
  return m ? m[1] : null;
}
