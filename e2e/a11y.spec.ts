import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { TodoPage } from "./helpers.ts";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

async function violations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    nodes: violation.nodes.map((node) => node.target.join(" ")),
  }));
}

async function fill(todo: TodoPage) {
  await todo.page.clock.setFixedTime(new Date("2026-12-14T10:00:00"));
  await todo.open();
  await todo.add("Call the bank 2026-12-01 !high #admin", "Buy oat milk !low", "Book train tickets friday");
  await todo.page.getByLabel("Done: Buy oat milk").check();
}

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [375, 1280]) {
    test.describe(`${colorScheme}, ${String(width)} px`, () => {
      test.use({ colorScheme, viewport: { width, height: 800 } });

      test("empty list has no axe violation", async ({ page }) => {
        const todo = new TodoPage(page);
        await todo.open();
        expect(await violations(page)).toEqual([]);
      });

      test("list with tasks has no axe violation", async ({ page }) => {
        const todo = new TodoPage(page);
        await fill(todo);
        expect(await violations(page)).toEqual([]);
      });

      test("editing, empty search result and the help dialog have no axe violation", async ({ page }) => {
        const todo = new TodoPage(page);
        await fill(todo);
        await page.getByRole("button", { name: "Edit task: Call the bank" }).click();
        expect(await violations(page)).toEqual([]);
        await page.keyboard.press("Escape");

        await todo.search.fill("zzz");
        expect(await violations(page)).toEqual([]);

        await page.getByRole("button", { name: /Shortcuts/ }).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });

      test("the read-only storage notice has no axe violation", async ({ page }) => {
        await page.addInitScript(() => {
          Storage.prototype.getItem = () => {
            throw new DOMException("denied", "SecurityError");
          };
        });
        const todo = new TodoPage(page);
        await todo.open();
        await expect(page.getByRole("alert")).toBeVisible();
        await todo.add("Kept for this session");
        expect(await violations(page)).toEqual([]);
      });
    });
  }
}

test("every control has an accessible name and the page has one main landmark and one h1", async ({ page }) => {
  const todo = new TodoPage(page);
  await fill(todo);
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const unnamed = await page.evaluate(() =>
    Array.from(document.querySelectorAll("button, input, select"))
      .filter((element) => {
        const control = element as HTMLInputElement;
        const label = control.getAttribute("aria-label") ?? control.labels?.[0]?.textContent ?? control.textContent;
        return label.trim() === "";
      })
      .map((element) => element.outerHTML),
  );
  expect(unnamed).toEqual([]);
});
