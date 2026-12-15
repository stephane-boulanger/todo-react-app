import { expect, test } from "@playwright/test";
import { TodoPage } from "./helpers.ts";

test("the whole flow works with the keyboard only", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();

  // "N" focuses the entry field from anywhere outside a text field.
  await page.keyboard.press("n");
  await expect(todo.entry).toBeFocused();
  for (const line of ["Alpha", "Bravo", "Charlie"]) {
    await page.keyboard.type(line);
    await page.keyboard.press("Enter");
  }
  await expect(todo.texts).toHaveText(["Alpha", "Bravo", "Charlie"]);
  await expect(todo.status).toHaveText(/Added: Charlie\./);

  // Reorder with the arrows on the handle; the focus stays on it.
  await todo.handle("Charlie").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(todo.texts).toHaveText(["Charlie", "Alpha", "Bravo"]);
  await expect(todo.handle("Charlie")).toBeFocused();
  await expect(todo.status).toHaveText(/Charlie: position 1 of 3\./);
  await page.keyboard.press("ArrowUp");
  await expect(todo.texts).toHaveText(["Charlie", "Alpha", "Bravo"]);

  // Complete with Space on the checkbox.
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Done: Charlie")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByLabel("Done: Charlie")).toBeChecked();
  await expect(todo.status).toHaveText(/Completed: Charlie\./);

  // Edit: Enter on the Edit button, type, Enter; the focus returns to the button.
  await page.getByRole("button", { name: "Edit task: Alpha" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Edit task: Alpha" })).toBeFocused();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Alfa");
  await page.keyboard.press("Enter");
  await expect(todo.texts).toHaveText(["Charlie", "Alfa", "Bravo"]);
  await expect(page.getByRole("button", { name: "Edit task: Alfa" })).toBeFocused();

  // Escape cancels and also returns the focus.
  await page.keyboard.press("Enter");
  await page.keyboard.type("x");
  await page.keyboard.press("Escape");
  await expect(todo.texts).toHaveText(["Charlie", "Alfa", "Bravo"]);
  await expect(page.getByRole("button", { name: "Edit task: Alfa" })).toBeFocused();

  // Delete: the focus moves to the next task, then to the previous one, then to the entry field.
  await page.getByRole("button", { name: "Delete task: Alfa" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Delete task: Bravo" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Delete task: Charlie" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(todo.entry).toBeFocused();
  await expect(todo.rows).toHaveCount(0);

  // Undo and redo with the keyboard, outside a text field.
  await page.getByRole("button", { name: /Shortcuts/ }).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(todo.texts).toHaveText(["Charlie"]);
  await expect(todo.status).toHaveText(/Undone\./);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(todo.texts).toHaveText(["Charlie", "Bravo"]);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(todo.texts).toHaveText(["Charlie"]);
});

test("shortcuts do not fire while typing, and the help dialog traps them", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.entry.focus();
  await page.keyboard.type("n/? plan");
  await expect(todo.entry).toHaveValue("n/? plan");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("Enter");

  await page.getByRole("button", { name: /Shortcuts/ }).focus();
  await page.keyboard.press("/");
  await expect(todo.search).toBeFocused();
  await page.keyboard.type("plan");
  await expect(todo.status).toHaveText(/1 task shown\./);

  await page.getByRole("button", { name: /Shortcuts/ }).focus();
  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("n");
  await expect(todo.entry).not.toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: /Shortcuts/ })).toBeFocused();
});

test("reorders under a filter with the keyboard", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.add("Alpha", "Hidden", "Bravo");
  await page.getByLabel("Done: Hidden").check();
  await page.getByRole("button", { name: "active" }).click();

  await todo.handle("Bravo").focus();
  await page.keyboard.press("ArrowUp");
  await expect(todo.texts).toHaveText(["Bravo", "Alpha"]);
  await page.getByRole("button", { name: "all", exact: true }).click();
  await expect(todo.texts).toHaveText(["Bravo", "Alpha", "Hidden"]);
});

test("the focus stays on a control when the focused one leaves the page or is disabled", async ({ page }) => {
  const todo = new TodoPage(page);
  const focusIsKept = async () => {
    await expect.poll(() => page.evaluate(() => document.activeElement === document.body)).toBe(false);
  };
  await todo.open();
  await todo.add("Alpha", "Bravo");

  // Completing a task under "active" hides it: the focus goes to the same control of the next task.
  await page.getByRole("button", { name: "active" }).click();
  await page.getByLabel("Done: Alpha").focus();
  await page.keyboard.press("Space");
  await expect(todo.texts).toHaveText(["Bravo"]);
  await expect(page.getByLabel("Done: Bravo")).toBeFocused();
  // The last one leaves: the entry field.
  await page.keyboard.press("Space");
  await expect(todo.rows).toHaveCount(0);
  await expect(todo.entry).toBeFocused();
  await page.getByRole("button", { name: "all" }).click();

  // Renaming a task out of the search result: the search field.
  await todo.search.fill("alpha");
  await page.getByRole("button", { name: "Edit task: Alpha" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Coffee");
  await page.keyboard.press("Enter");
  await expect(todo.rows).toHaveCount(0);
  await expect(todo.search).toBeFocused();
  await todo.search.fill("");

  // Undo until it is disabled: Redo takes the focus; and back.
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  await undo.focus();
  while (await undo.isEnabled()) {
    await page.keyboard.press("Enter");
    await focusIsKept();
  }
  await expect(redo).toBeFocused();
  while (await redo.isEnabled()) {
    await page.keyboard.press("Enter");
    await focusIsKept();
  }
  await expect(undo).toBeFocused();

  // Undoing the add of the task whose handle has the focus.
  await todo.add("Delta");
  await todo.handle("Delta").focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(todo.texts).not.toContainText(["Delta"]);
  await focusIsKept();
});

test("the focus guard picks the control with the same role and never takes the focus back", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.add("Tea", "TeaTwo");

  // Renaming a task out of a search that still shows another one: the Edit button of that one.
  await todo.search.fill("tea");
  await page.getByRole("button", { name: "Edit task: Tea", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Coffee");
  await page.keyboard.press("Enter");
  await expect(todo.texts).toHaveText(["TeaTwo"]);
  await expect(page.getByRole("button", { name: "Edit task: TeaTwo" })).toBeFocused();
  await todo.search.fill("");

  // Ending an edit by clicking outside any control saves it and leaves the focus alone.
  await page.getByRole("button", { name: "Edit task: Coffee" }).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Mocha");
  await page.mouse.click(5, 5);
  await expect(todo.texts).toHaveText(["Mocha", "TeaTwo"]);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);

  // Typing is never interrupted.
  await todo.entry.focus();
  await page.keyboard.type("Milk");
  await expect(todo.entry).toBeFocused();
  await expect(todo.entry).toHaveValue("Milk");
});
