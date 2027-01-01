import { expect, test } from "@playwright/test";
import { TodoPage } from "./helpers.ts";

test.beforeEach(async ({ page }) => {
  // A fixed clock makes "tomorrow" and "Overdue" the same on every run.
  await page.clock.setFixedTime(new Date("2026-12-14T10:00:00"));
});

test("adds a task from one line and keeps it after a reload", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await expect(page.getByText("Nothing to do yet")).toBeVisible();

  await todo.entry.fill("Call the bank tomorrow !high #admin");
  await expect(page.locator("#new-task-preview")).toContainText("Due Tue, Dec 15, 2026");
  await todo.entry.press("Enter");

  await expect(todo.entry).toHaveValue("");
  await expect(todo.texts).toHaveText(["Call the bank"]);
  const row = todo.row("Call the bank");
  await expect(row.getByLabel("Priority of: Call the bank")).toHaveValue("high");
  await expect(row.getByLabel("Due date of: Call the bank")).toHaveValue("2026-12-15");
  await expect(row.getByText("#admin")).toBeVisible();

  await page.reload();
  await expect(todo.texts).toHaveText(["Call the bank"]);
  expect(await todo.stored()).toMatchObject({
    version: 3,
    tasks: [{ text: "Call the bank", priority: "high", due: "2026-12-15", tags: ["admin"] }],
  });
});

test("ignores empty input and cuts a very long one", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.add("", "    ");
  await expect(todo.rows).toHaveCount(0);
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(page.getByRole("alert")).toHaveText("Type a task first.");
  await expect(page.getByPlaceholder(/Pay rent/)).toBeFocused();

  await todo.add("W".repeat(501));
  expect((await todo.texts.first().textContent())?.length).toBe(200);
  await page.setViewportSize({ width: 375, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("completes, edits and deletes a task", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.add("Alpha", "Bravo", "Charlie");

  await page.getByLabel("Done: Bravo").check();
  await expect(page.getByText("2 tasks left · 3 in total")).toBeVisible();

  await todo.texts.filter({ hasText: "Alpha" }).dblclick();
  const edit = page.getByRole("textbox", { name: "Edit task: Alpha" });
  await edit.fill("Alfa");
  await edit.press("Enter");
  await expect(todo.texts).toHaveText(["Alfa", "Bravo", "Charlie"]);

  await page.getByRole("button", { name: "Edit task: Charlie" }).click();
  await page.getByRole("textbox", { name: "Edit task: Charlie" }).fill("Changed");
  await page.keyboard.press("Escape");
  await expect(todo.texts).toHaveText(["Alfa", "Bravo", "Charlie"]);

  await page.getByRole("button", { name: "Delete task: Bravo" }).click();
  await expect(todo.texts).toHaveText(["Alfa", "Charlie"]);
});

test("filters, searches and shows overdue tasks", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.add("Buy café filters #home", "Pay rent 2026-12-01", "Call the bank");
  await page.getByLabel("Done: Call the bank").check();

  await expect(todo.row("Pay rent").getByText("Overdue")).toBeVisible();
  await expect(page.getByText("Overdue")).toHaveCount(1);

  await page.getByRole("button", { name: "active" }).click();
  await expect(todo.texts).toHaveText(["Buy café filters", "Pay rent"]);
  await page.getByRole("button", { name: "completed" }).click();
  await expect(todo.texts).toHaveText(["Call the bank"]);
  await page.getByRole("button", { name: "all", exact: true }).click();

  await todo.search.fill("cafe");
  await expect(todo.texts).toHaveText(["Buy café filters"]);
  await expect(page.getByText("2 tasks left · 3 in total · 1 shown")).toBeVisible();
  await todo.search.fill("#home");
  await expect(todo.texts).toHaveText(["Buy café filters"]);
  await todo.search.fill("zzz");
  await expect(page.getByText("No task matches the current filter.")).toBeVisible();
});

test("undoes and redoes changes", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  await expect(undo).toBeDisabled();

  await todo.add("Alpha", "Bravo");
  await page.getByRole("button", { name: "Delete task: Alpha" }).click();
  await expect(todo.texts).toHaveText(["Bravo"]);

  await undo.click();
  await expect(todo.texts).toHaveText(["Alpha", "Bravo"]);
  await redo.click();
  await expect(todo.texts).toHaveText(["Bravo"]);
  await expect(redo).toBeDisabled();

  await undo.click();
  await todo.add("Charlie");
  await expect(redo).toBeDisabled();
  await expect(todo.texts).toHaveText(["Alpha", "Bravo", "Charlie"]);
});

test("reorders with the mouse, as one undo step", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.add("Alpha", "Bravo", "Charlie", "Delta");

  const from = await todo.handle("Alpha").boundingBox();
  const to = await todo.handle("Charlie").boundingBox();
  if (from === null || to === null) throw new Error("handles not found");
  await page.mouse.move(from.x + 4, from.y + 4);
  await page.mouse.down();
  await page.mouse.move(to.x + 4, to.y + 4, { steps: 8 });
  await expect(todo.row("Charlie")).toHaveClass(/dropAfter/);
  await page.mouse.up();
  await expect(todo.texts).toHaveText(["Bravo", "Charlie", "Alpha", "Delta"]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(todo.texts).toHaveText(["Alpha", "Bravo", "Charlie", "Delta"]);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });

  test("reorders with a finger, as one undo step", async ({ page }) => {
    const todo = new TodoPage(page);
    await todo.open();
    await todo.add("Alpha", "Bravo", "Charlie", "Delta");

    const from = await todo.handle("Alpha").boundingBox();
    const to = await todo.handle("Charlie").boundingBox();
    if (from === null || to === null) throw new Error("handles not found");
    const x = from.x + from.width / 2;
    const start = from.y + from.height / 2;
    const end = to.y + to.height / 2;

    // Real touch events through the DevTools protocol: page.touchscreen only knows how to tap.
    const client = await page.context().newCDPSession(page);
    const touch = (type: string, y?: number) =>
      client.send("Input.dispatchTouchEvent", {
        type: type as "touchStart",
        touchPoints: y === undefined ? [] : [{ x, y }],
      });
    await touch("touchStart", start);
    for (let step = 1; step <= 8; step += 1) await touch("touchMove", start + ((end - start) * step) / 8);
    await expect(todo.row("Charlie")).toHaveClass(/dropAfter/);
    await touch("touchEnd");
    await expect(todo.texts).toHaveText(["Bravo", "Charlie", "Alpha", "Delta"]);

    // The page did not scroll under the finger.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(todo.texts).toHaveText(["Alpha", "Bravo", "Charlie", "Delta"]);
  });
});
