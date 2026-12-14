import { describe, expect, it } from "vitest";
import { countActive, filterTasks, foldText, isOverdue, toIsoDay } from "./filters.ts";
import type { Task, TaskList } from "./tasks.ts";

const task = (id: string, text: string, done = false): Task => ({
  id,
  text,
  done,
  priority: "normal",
  due: null,
});

const tasks: TaskList = [
  task("a", "Call the bank"),
  task("b", "Buy café filters", true),
  task("c", "Bank holiday: BOOK the train"),
  task("d", "Écrire à Zoë", true),
];

const ids = (list: TaskList) => list.map((item) => item.id).join("");

describe("filterTasks", () => {
  it.each([
    ["all", "", "abcd"],
    ["active", "", "ac"],
    ["completed", "", "bd"],
    ["all", "bank", "ac"],
    ["all", "BANK", "ac"],
    ["all", "cafe", "b"],
    ["all", "ecrire zoe", "d"],
    ["all", "bank book", "c"],
    ["all", "book bank", "c"],
    ["active", "bank", "ac"],
    ["completed", "bank", ""],
    ["all", "   ", "abcd"],
    ["all", "zzz", ""],
    ["all", ".*", ""],
  ] as const)("status %s, query %j: %s", (status, query, expected) => {
    expect(ids(filterTasks(tasks, { status, query }))).toBe(expected);
  });

  it("gives an empty list for an empty list", () => {
    expect(filterTasks([], { status: "all", query: "" })).toEqual([]);
  });
});

describe("foldText", () => {
  it("removes accents and case", () => {
    expect(foldText("Crème BRÛLÉE à Zoë")).toBe("creme brulee a zoe");
  });
});

describe("countActive", () => {
  it("counts the tasks that are not done", () => {
    expect(countActive(tasks)).toBe(2);
    expect(countActive([])).toBe(0);
  });
});

describe("toIsoDay", () => {
  it("uses the local calendar day, zero padded", () => {
    expect(toIsoDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(toIsoDay(new Date(2026, 11, 31, 0, 0))).toBe("2026-12-31");
  });
});

describe("isOverdue", () => {
  const today = "2026-12-14";

  it.each([
    [{ done: false, due: "2026-12-13" }, true],
    [{ done: false, due: "2026-12-14" }, false],
    [{ done: false, due: "2026-12-15" }, false],
    [{ done: false, due: "2025-12-31" }, true],
    [{ done: true, due: "2026-12-13" }, false],
    [{ done: false, due: null }, false],
  ])("%j: %s", (item, expected) => {
    expect(isOverdue(item, today)).toBe(expected);
  });
});
