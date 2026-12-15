import { expect, test } from "@playwright/test";
import { dragTo, openPage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await openPage(page, "Projets");
  await expect(page.getByTestId("table-view")).toBeVisible();
});

test("vue tableau : lignes du seed, édition d'une cellule, ajout d'une ligne", async ({ page }) => {
  await expect(page.getByTestId("table-row")).toHaveCount(4);
  await page.getByTestId("table-new-row").click();
  await expect(page.getByTestId("table-row")).toHaveCount(5);
  const last = page.getByTestId("table-row").last();
  await last.getByTestId("cell-title").click();
  await page.getByTestId("cell-input").fill("Nouvelle ligne E2E");
  await page.keyboard.press("Enter");
  await expect(last).toContainText("Nouvelle ligne E2E");
  await page.reload();
  await expect(page.getByTestId("table-view")).toContainText("Nouvelle ligne E2E");
});

test("sélection : créer une option et l'assigner", async ({ page }) => {
  const row = page.getByTestId("table-row").filter({ hasText: "Application mobile" });
  await row.getByTestId("cell-multi_select").click();
  await page.getByTestId("option-input").fill("Mobile");
  await page.getByTestId("option-create").click();
  await page.keyboard.press("Escape");
  await expect(row).toContainText("Mobile");
});

test("filtre par statut", async ({ page }) => {
  await page.getByTestId("add-filter").click();
  await page.getByRole("dialog").getByRole("button", { name: "Statut" }).click();
  await page.getByTestId("filter-options").getByText("Terminé").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("table-row")).toHaveCount(1);
  await expect(page.getByTestId("table-row")).toContainText("Charte graphique");
  // nettoyage : retirer le filtre
  await page.getByTestId("filter-chip").click();
  await page.getByTitle("Supprimer le filtre").click();
  await expect(page.getByTestId("table-row")).not.toHaveCount(1);
});

test("ajouter une propriété Nombre", async ({ page }) => {
  await page.getByTestId("add-property").click();
  await page.getByTestId("type-checkbox").click();
  await expect(page.getByTestId("column-header").filter({ hasText: "Case à cocher" })).toBeVisible();
});

test("vue Kanban : glisser une carte vers « Terminé »", async ({ page }) => {
  await page.getByTestId("view-tab").filter({ hasText: "Kanban" }).click();
  await expect(page.getByTestId("board-view")).toBeVisible();
  const card = page.getByTestId("board-card").filter({ hasText: "Migration Kubernetes" });
  const done = page.getByTestId("board-column").filter({ hasText: "Terminé" }).first();
  await dragTo(page, card, done, { yRatio: 0.8 });
  await expect(done.getByTestId("board-card").filter({ hasText: "Migration Kubernetes" })).toBeVisible();
  await page.reload();
  await page.getByTestId("view-tab").filter({ hasText: "Kanban" }).click();
  await expect(
    page
      .getByTestId("board-column")
      .filter({ hasText: "Terminé" })
      .first()
      .getByTestId("board-card")
      .filter({ hasText: "Migration Kubernetes" }),
  ).toBeVisible();
});

test("ouvrir une ligne en aperçu latéral avec ses propriétés", async ({ page }) => {
  const row = page.getByTestId("table-row").filter({ hasText: "Refonte du site" });
  await row.hover();
  await row.getByTestId("open-row").click();
  const peek = page.getByTestId("row-peek");
  await expect(peek).toBeVisible();
  await expect(peek.getByTestId("page-title")).toHaveValue("Refonte du site");
  await expect(peek.getByTestId("row-properties")).toContainText("Statut");
  await expect(peek.getByTestId("row-properties")).toContainText("En cours");
});

test("vues calendrier et galerie", async ({ page }) => {
  await page.getByTestId("view-tab").filter({ hasText: "Calendrier" }).click();
  await expect(page.getByTestId("calendar-view")).toBeVisible();
  await expect(page.getByTestId("calendar-card").filter({ hasText: "Refonte du site" })).toBeVisible();
  await page.getByTestId("add-view").click();
  await page.getByTestId("add-view-gallery").click();
  await expect(page.getByTestId("gallery-view")).toBeVisible();
  await expect(page.getByTestId("gallery-card")).not.toHaveCount(0);
});
