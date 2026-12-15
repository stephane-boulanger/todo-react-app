import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

export const STORAGE_KEY = "todo-react-app:tasks";

export class TodoPage {
  readonly entry: Locator;
  readonly search: Locator;
  readonly rows: Locator;
  readonly texts: Locator;
  readonly status: Locator;

  constructor(readonly page: Page) {
    this.entry = page.getByRole("textbox", { name: "New task" });
    this.search = page.getByRole("searchbox", { name: "Search tasks" });
    this.rows = page.getByRole("list", { name: "Tasks" }).getByRole("listitem");
    this.texts = page.locator(".taskText");
    this.status = page.getByRole("status");
  }

  async open() {
    await this.page.goto("./");
    await expect(this.entry).toBeVisible();
  }

  async add(...lines: string[]) {
    for (const line of lines) {
      await this.entry.fill(line);
      await this.entry.press("Enter");
    }
  }

  row(text: string): Locator {
    return this.rows.filter({ has: this.page.getByText(text, { exact: true }) });
  }

  handle(text: string): Locator {
    return this.page.getByRole("button", { name: `Move task: ${text}` });
  }

  async stored(): Promise<unknown> {
    return this.page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null") as unknown, STORAGE_KEY);
  }

  /** Puts a raw value in storage, then reloads so the app reads it. */
  async seed(value: unknown) {
    await this.page.evaluate(
      ([key, raw]) => {
        localStorage.setItem(key, raw);
      },
      [STORAGE_KEY, typeof value === "string" ? value : JSON.stringify(value)] as const,
    );
    await this.page.reload();
  }
}
