import { expect, test } from "@playwright/test";
import { TodoPage } from "./helpers.ts";

for (const width of [375, 768, 1440]) {
  test(`no horizontal scroll at ${String(width)} px, even with long content`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const todo = new TodoPage(page);
    await todo.open();
    await todo.add(
      `${"W".repeat(200)} 2027-01-15 !high #a-very-long-tag-name-of-30-chars #second #third`,
      "Short",
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await page.getByRole("button", { name: /^Edit task: W/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Shortcuts/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test.describe("dark colour scheme", () => {
  test.use({ colorScheme: "dark" });

  test("uses a dark page and light text", async ({ page }) => {
    await new TodoPage(page).open();
    const colors = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      return [style.backgroundColor, style.color];
    });
    expect(colors).toEqual(["rgb(13, 17, 23)", "rgb(230, 237, 243)"]);
  });
});

test("uses a light page by default", async ({ page }) => {
  await new TodoPage(page).open();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(246, 247, 249)");
});

test("animates state changes briefly", async ({ page }) => {
  await new TodoPage(page).open();
  const duration = await page
    .getByRole("button", { name: "Add Task" })
    .evaluate((button) => getComputedStyle(button).transitionDuration);
  expect(duration).toContain("0.12s");
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("removes every transition and animation", async ({ page }) => {
    const todo = new TodoPage(page);
    await todo.open();
    await todo.add("Alpha");
    const durations = await page.evaluate(() =>
      Array.from(document.querySelectorAll("*")).flatMap((element) => {
        const style = getComputedStyle(element);
        return [style.transitionDuration, style.animationName];
      }),
    );
    expect(new Set(durations)).toEqual(new Set(["0s", "none"]));
  });
});

test("shows a visible focus ring on keyboard focus", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.add("Alpha");
  for (const target of [
    todo.entry,
    todo.search,
    page.getByRole("button", { name: "active" }),
    todo.handle("Alpha"),
    page.getByLabel("Done: Alpha"),
    page.getByRole("button", { name: "Delete task: Alpha" }),
  ]) {
    await page.locator("h1").click();
    await target.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(target).toBeFocused();
    const outline = await target.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.outlineStyle, style.outlineWidth];
    });
    expect(outline).toEqual(["solid", "2px"]);
  }
});
