import { describe, expect, it } from "vitest";
import { parseTasks } from "./storage.ts";

describe("parseTasks", () => {
  it("reads a saved list", () => {
    const saved = [{ id: "a", text: "Alpha", done: true }];
    expect(parseTasks(saved)).toEqual(saved);
  });

  it("reads a list saved before tasks could be completed", () => {
    expect(parseTasks([{ id: "a", text: "Alpha" }])).toEqual([
      { id: "a", text: "Alpha", done: false },
    ]);
  });

  it.each([null, undefined, 42, "tasks", {}, { length: 1 }])(
    "gives an empty list for %j",
    (value) => {
      expect(parseTasks(value)).toEqual([]);
    },
  );

  it("drops unreadable items and keeps the others in order", () => {
    const saved = [
      { id: "a", text: "Alpha", done: false },
      null,
      "text",
      { id: 2, text: "Numeric id" },
      { id: "b" },
      { id: "c", text: "Charlie", done: "yes" },
    ];
    expect(parseTasks(saved)).toEqual([
      { id: "a", text: "Alpha", done: false },
      { id: "c", text: "Charlie", done: false },
    ]);
  });

  it("keeps the first of two items with the same id", () => {
    const saved = [
      { id: "a", text: "First" },
      { id: "a", text: "Second" },
    ];
    expect(parseTasks(saved).map((task) => task.text)).toEqual(["First"]);
  });

  it("does not keep extra fields", () => {
    expect(parseTasks([{ id: "a", text: "Alpha", done: false, admin: true }])).toEqual([
      { id: "a", text: "Alpha", done: false },
    ]);
  });
});
