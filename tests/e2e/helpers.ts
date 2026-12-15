import { expect, type Locator, type Page } from "@playwright/test";

export async function openPage(page: Page, title: string) {
  await page.getByTestId("page-tree").getByTestId("tree-item-link").filter({ hasText: title }).first().click();
  await expect(page.getByTestId("page-title")).toHaveValue(title);
}

/** Clique sur un élément qui crée une page puis attend d'être sur la nouvelle page. */
export async function createVia(page: Page, trigger: Locator) {
  const before = page.url();
  await trigger.click({ force: true });
  await expect(page).not.toHaveURL(before);
  await expect(page.getByTestId("page-view")).toHaveAttribute("data-page-id", page.url().split("/").pop()!);
}

export async function newPage(page: Page, title: string) {
  await createVia(page, page.getByTestId("sidebar-add-page"));
  const t = page.getByTestId("page-title");
  await expect(t).toHaveValue("");
  await t.fill(title);
  await t.blur();
  await expect(page.getByTestId("page-tree")).toContainText(title);
}

export function editorContent(page: Page) {
  return page.locator(".notion-editor [contenteditable=true]").first();
}

export async function waitEditorSynced(page: Page) {
  await expect(page.getByTestId("editor")).toHaveAttribute("data-synced", "true");
}

/** Glisser-déposer pas à pas (dnd-kit nécessite des mouvements de souris réels). */
export async function dragTo(page: Page, from: Locator, to: Locator, opts: { yRatio?: number } = {}) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 8, a.y + a.height / 2 + 8, { steps: 4 });
  const ty = b.y + b.height * (opts.yRatio ?? 0.5);
  await page.mouse.move(b.x + b.width / 2, ty, { steps: 15 });
  await page.mouse.move(b.x + b.width / 2 + 2, ty + 1, { steps: 3 });
  await page.mouse.up();
}
