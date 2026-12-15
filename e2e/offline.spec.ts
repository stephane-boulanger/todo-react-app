import { expect, test } from "@playwright/test";
import { TodoPage } from "./helpers.ts";

test("opens and works without network after the first visit", async ({ page, context }) => {
  const todo = new TodoPage(page);
  await todo.open();
  // The service worker has stored the files and controls the page.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await todo.add("Written online");

  await context.setOffline(true);
  await page.reload();
  await expect(todo.texts).toHaveText(["Written online"]);
  await todo.add("Written offline tomorrow");
  await page.reload();
  await expect(todo.texts).toHaveText(["Written online", "Written offline"]);

  // A second tab, opened offline, starts too.
  const second = await context.newPage();
  await second.goto("./index.html");
  await expect(second.locator(".taskText")).toHaveCount(2);
});

test("serves a valid web app manifest with its icons", async ({ page, request }) => {
  await page.goto("./");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifestUrl = new URL(href ?? "", page.url());
  const manifest = (await (await request.get(manifestUrl.href)).json()) as {
    name: string;
    display: string;
    start_url: string;
    icons: { src: string; sizes: string }[];
  };
  expect(manifest).toMatchObject({ name: "To-do list", display: "standalone", start_url: "." });
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, manifestUrl).href);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
});
