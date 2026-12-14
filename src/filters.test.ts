import { describe, expect, it } from "vitest";
import {
  countActive,
  filterTasks,
  foldText,
  isOverdue,
  moveTargetIndex,
  toIsoDay,
} from "./filters.ts";
import { tasksReducer } from "./tasks.ts";
import type { Task, TaskList } from "./tasks.ts";

const task = (id: string, text: string, done = false, tags: string[] = []): Task => ({
  id,
  text,
  done,
  priority: "normal",
  due: null,
  tags,
});

const tasks: TaskList = [
  task("a", "Call the bank"),
  task("b", "Buy café filters", true),
  task("c", "Bank holiday: BOOK the train", false, ["travel", "admin"]),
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
    ["all", "#travel", "c"],
    ["all", "travel", "c"],
    ["all", "#ADMIN bank", "c"],
    ["all", "#trav", "c"],
    ["all", "#bank", ""],
  ] as const)("status %s, query %j: %s", (status, query, expected) => {
    expect(ids(filterTasks(tasks, { status, query }))).toBe(expected);
  });

  it("gives an empty list for an empty list", () => {
    expect(filterTasks([], { status: "all", query: "" })).toEqual([]);
  });
});

describe("moveTargetIndex", () => {
  const all: TaskList = ["a", "x", "b", "y", "c"].map((id) => task(id, id, id === "x" || id === "y"));
  const active = filterTasks(all, { status: "active", query: "" });
  const order = (id: string, visibleIndex: number, visible: TaskList = active) => {
    const toIndex = moveTargetIndex(all, visible, id, visibleIndex);
    if (toIndex === undefined) return undefined;
    const moved = tasksReducer(all, { type: "moved", id, toIndex });
    return `${ids(moved)} ${ids(filterTasks(moved, { status: "active", query: "" }))}`;
  };

  it.each([
    ["a", 1, "xbayc bac"],
    ["a", 2, "xbyca bca"],
    ["c", 0, "caxby cab"],
    ["c", 1, "axcby acb"],
    ["b", 0, "baxyc bac"],
    ["a", 99, "xbyca bca"],
    ["c", -3, "caxby cab"],
  ])("with hidden tasks, %s to visible index %i: %s", (id, visibleIndex, expected) => {
    expect(order(id, visibleIndex)).toBe(expected);
  });

  it("gives the plain index when nothing is hidden", () => {
    expect(moveTargetIndex(all, all, "a", 3)).toBe(3);
  });

  it("gives undefined when the task would not move or is not visible", () => {
    expect(moveTargetIndex(all, active, "b", 1)).toBeUndefined();
    expect(moveTargetIndex(all, active, "a", -1)).toBeUndefined();
    expect(moveTargetIndex(all, active, "x", 0)).toBeUndefined();
    expect(moveTargetIndex(all, [], "a", 0)).toBeUndefined();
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
