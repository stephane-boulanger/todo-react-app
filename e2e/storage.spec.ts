import { expect, test } from "@playwright/test";
import { TodoPage } from "./helpers.ts";

test("reads a list saved by the first release and rewrites it in the current format", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.seed([
    { id: "1", text: "From the first release" },
    { id: "2", text: "With done", done: true },
  ]);
  await expect(todo.texts).toHaveText(["From the first release", "With done"]);
  await expect(page.getByLabel("Done: With done")).toBeChecked();
  expect(await todo.stored()).toEqual({
    version: 3,
    tasks: [
      { id: "1", text: "From the first release", done: false, priority: "normal", due: null, tags: [] },
      { id: "2", text: "With done", done: true, priority: "normal", due: null, tags: [] },
    ],
  });
});

test("reads a version 2 list", async ({ page }) => {
  const todo = new TodoPage(page);
  await todo.open();
  await todo.seed({
    version: 2,
    tasks: [{ id: "1", text: "No tags yet", done: false, priority: "high", due: "2027-01-15" }],
  });
  await expect(todo.texts).toHaveText(["No tags yet"]);
  await expect(page.getByLabel("Priority of: No tags yet")).toHaveValue("high");
});

for (const [name, raw] of [
  ["truncated JSON", '{"version":3,"tasks":[{"id"'],
  ["a newer version", JSON.stringify({ version: 99, tasks: [{ id: "n", text: "Newer" }] })],
  ["a wrong type", "42"],
] as const) {
  test(`starts empty and keeps a copy of ${name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const todo = new TodoPage(page);
    await todo.open();
    await todo.seed(raw);
    await expect(page.getByText("Nothing to do yet")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("todo-react-app:tasks:unreadable"))).toBe(raw);
    await todo.add("Still works");
    await expect(todo.texts).toHaveText(["Still works"]);
    expect(errors).toEqual([]);
  });
}
