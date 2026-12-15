import { expect, test } from "@playwright/test";
import { createVia, dragTo, editorContent, newPage, openPage, waitEditorSynced } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("page-tree")).toBeVisible();
});

test("créer une page, écrire du contenu, le retrouver après rechargement", async ({ page }) => {
  await newPage(page, "Compte rendu E2E");
  await waitEditorSynced(page);
  const editor = editorContent(page);
  await editor.click();
  await page.keyboard.type("Premier paragraphe persistant");
  await page.keyboard.press("Enter");
  await page.keyboard.type("# Un titre");
  await expect(page.getByRole("heading", { name: "Un titre" })).toBeVisible();
  // Laisse le serveur collab persister (debounce)
  await page.waitForTimeout(2500);
  await page.reload();
  await waitEditorSynced(page);
  await expect(editorContent(page)).toContainText("Premier paragraphe persistant");
  await expect(page.getByTestId("page-title")).toHaveValue("Compte rendu E2E");
  await expect(page.getByTestId("breadcrumb")).toContainText("Compte rendu E2E");
});

test("slash menu : insérer une sous-page", async ({ page }) => {
  await newPage(page, "Parent slash");
  await waitEditorSynced(page);
  await editorContent(page).click();
  await page.keyboard.type("/page");
  await page.getByRole("option", { name: /^Page/ }).first().click();
  await expect(page.getByTestId("page-link-block")).toBeVisible();
  await page.getByTestId("page-link-block").click();
  await expect(page.getByTestId("breadcrumb")).toContainText("Parent slash");
});

test("sous-page depuis la sidebar puis déplacement par glisser-déposer", async ({ page }) => {
  await newPage(page, "Dossier A");
  const parent = page.getByTestId("tree-item").filter({ hasText: "Dossier A" }).first();
  await parent.hover();
  await createVia(page, parent.getByTestId("tree-item-add"));
  await page.getByTestId("page-title").fill("Enfant A1");
  await page.getByTestId("page-title").blur();
  await expect(page.getByTestId("breadcrumb")).toContainText("Dossier A");

  await newPage(page, "Page à déplacer");
  const src = page.getByTestId("tree-item").filter({ hasText: "Page à déplacer" }).first();
  const target = page.getByTestId("tree-item").filter({ hasText: "Dossier A" }).first();
  await dragTo(page, src, target, { yRatio: 0.5 });
  await page.getByTestId("page-title").click();
  await expect(page.getByTestId("breadcrumb")).toContainText("Dossier A", { timeout: 10_000 });
});

test("recherche ⌘K plein texte", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByTestId("search-input").fill("Kubernetes");
  await expect(page.getByTestId("search-result").first()).toContainText("Migration Kubernetes");
  await page.getByTestId("search-result").first().click();
  await expect(page.getByTestId("page-title")).toHaveValue("Migration Kubernetes");
});

test("corbeille : supprimer puis restaurer", async ({ page }) => {
  await newPage(page, "Page éphémère");
  const item = page.getByTestId("tree-item").filter({ hasText: "Page éphémère" }).first();
  await item.hover();
  await item.getByRole("button", { name: "Actions" }).click();
  await page.getByTestId("menu-delete").click();
  await expect(page.getByTestId("page-tree")).not.toContainText("Page éphémère");
  await expect(page.getByTestId("archived-banner")).toBeVisible();

  await page.getByTestId("trash-button").click();
  const trashItem = page.getByTestId("trash-item").filter({ hasText: "Page éphémère" });
  await expect(trashItem).toBeVisible();
  await trashItem.getByTestId("trash-restore").click();
  await expect(page.getByTestId("page-tree")).toContainText("Page éphémère");
});

test("favoris", async ({ page }) => {
  await openPage(page, "Notes de réunion");
  await page.getByTestId("favorite-toggle").click();
  await expect(page.getByTestId("favorites")).toContainText("Notes de réunion");
});
