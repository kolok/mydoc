import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { mapProConnectClaims } from "@/lib/auth/proconnect";
import { documentNameForPage, pageIdFromDocumentName, yDocToPlaintext } from "@/lib/collab/plaintext";
import { positionAfter, positionBetween, positionForIndex } from "@/lib/ordering";
import { roleAllows } from "@/lib/permissions";

describe("ordre fractionnaire", () => {
  it("insère entre deux positions", () => {
    const a = positionAfter(null);
    const c = positionAfter(a);
    const b = positionBetween(a, c);
    expect([c, b, a].sort()).toEqual([a, b, c]);
  });
  it("position pour un index cible", () => {
    const list = ["a0", "a1", "a2"];
    const p = positionForIndex(list, 1);
    expect(p > "a0" && p < "a1").toBe(true);
    expect(positionForIndex(list, 3) > "a2").toBe(true);
    expect(positionForIndex(list, 0) < "a0").toBe(true);
  });
});

describe("permissions", () => {
  it("hiérarchie des rôles", () => {
    expect(roleAllows("viewer", "read")).toBe(true);
    expect(roleAllows("viewer", "edit")).toBe(false);
    expect(roleAllows("editor", "edit")).toBe(true);
    expect(roleAllows("editor", "admin")).toBe(false);
    expect(roleAllows("owner", "admin")).toBe(true);
    expect(roleAllows(null, "read")).toBe(false);
  });
});

describe("ProConnect", () => {
  it("mappe les claims en profil utilisateur", () => {
    const u = mapProConnectClaims({
      sub: "abc",
      email: "Agent@Gouv.FR",
      given_name: "Marie",
      usual_name: "Curie",
      siret: "123",
    });
    expect(u).toMatchObject({
      id: "abc",
      email: "agent@gouv.fr",
      name: "Marie Curie",
      emailVerified: true,
      siret: "123",
    });
  });
  it("utilise l'e-mail quand le nom est absent", () => {
    expect(mapProConnectClaims({ sub: "x", email: "a@b.fr" }).name).toBe("a@b.fr");
  });
});

describe("collaboration", () => {
  it("nom de document ↔ id de page", () => {
    const id = "3f1c2b8e-1d2a-4c5b-9e8f-0a1b2c3d4e5f";
    expect(pageIdFromDocumentName(documentNameForPage(id))).toBe(id);
    expect(pageIdFromDocumentName("page:../../etc")).toBeNull();
    expect(pageIdFromDocumentName("other")).toBeNull();
  });
  it("extrait le texte d'un document Yjs", () => {
    const doc = new Y.Doc();
    const frag = doc.getXmlFragment("document-store");
    const p1 = new Y.XmlElement("paragraph");
    const t1 = new Y.XmlText();
    t1.insert(0, "Bonjour le monde");
    p1.insert(0, [t1]);
    const p2 = new Y.XmlElement("heading");
    const t2 = new Y.XmlText();
    t2.insert(0, "Titre");
    p2.insert(0, [t2]);
    frag.insert(0, [p1, p2]);
    expect(yDocToPlaintext(doc)).toBe("Bonjour le monde\nTitre");
  });
});
