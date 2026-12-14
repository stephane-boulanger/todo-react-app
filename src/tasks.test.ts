import { describe, expect, it } from "vitest";
import { MAX_TEXT_LENGTH, normalizeText, tasksReducer } from "./tasks.ts";
import type { TaskAction, TaskList } from "./tasks.ts";

const abc: TaskList = Object.freeze([
  Object.freeze({ id: "a", text: "Alpha", done: false }),
  Object.freeze({ id: "b", text: "Bravo", done: true }),
  Object.freeze({ id: "c", text: "Charlie", done: false }),
]);

const ids = (tasks: TaskList) => tasks.map((task) => task.id).join("");

describe("normalizeText", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizeText("  Buy milk \n")).toBe("Buy milk");
  });

  it("cuts to the maximum length", () => {
    expect(normalizeText("x".repeat(MAX_TEXT_LENGTH + 50))).toHaveLength(MAX_TEXT_LENGTH);
  });

  it("counts an emoji as one character and never splits it", () => {
    const text = normalizeText("😀".repeat(MAX_TEXT_LENGTH + 1));
    expect(Array.from(text)).toHaveLength(MAX_TEXT_LENGTH);
    expect(text.endsWith("😀")).toBe(true);
  });

  it("leaves no trailing space after the cut", () => {
    const text = normalizeText("x".repeat(MAX_TEXT_LENGTH - 1) + " y");
    expect(text).toBe("x".repeat(MAX_TEXT_LENGTH - 1));
  });
});

describe("tasksReducer: added", () => {
  it("appends a new, not done task with normalized text", () => {
    const next = tasksReducer(abc, { type: "added", id: "d", text: "  Delta " });
    expect(next).toEqual([...abc, { id: "d", text: "Delta", done: false }]);
  });

  it.each(["", "   ", "\n\t"])("ignores blank text %j", (text) => {
    expect(tasksReducer(abc, { type: "added", id: "d", text })).toBe(abc);
  });

  it("ignores an id that already exists", () => {
    expect(tasksReducer(abc, { type: "added", id: "a", text: "Again" })).toBe(abc);
  });

  it("accepts two tasks with the same text", () => {
    const next = tasksReducer(abc, { type: "added", id: "d", text: "Alpha" });
    expect(next.map((task) => task.text)).toEqual(["Alpha", "Bravo", "Charlie", "Alpha"]);
  });
});

describe("tasksReducer: toggled", () => {
  it("flips only the targeted task, both ways", () => {
    const once = tasksReducer(abc, { type: "toggled", id: "a" });
    expect(once.map((task) => task.done)).toEqual([true, true, false]);
    const twice = tasksReducer(once, { type: "toggled", id: "a" });
    expect(twice).toEqual(abc);
  });

  it("keeps untouched tasks by reference", () => {
    const next = tasksReducer(abc, { type: "toggled", id: "a" });
    expect(next[1]).toBe(abc[1]);
  });
});

describe("tasksReducer: edited", () => {
  it("replaces the text with its normalized form and keeps done", () => {
    const next = tasksReducer(abc, { type: "edited", id: "b", text: " Beta " });
    expect(next[1]).toEqual({ id: "b", text: "Beta", done: true });
  });

  it("ignores blank text", () => {
    expect(tasksReducer(abc, { type: "edited", id: "b", text: "  " })).toBe(abc);
  });

  it("ignores an unchanged text", () => {
    expect(tasksReducer(abc, { type: "edited", id: "b", text: "Bravo " })).toBe(abc);
  });
});

describe("tasksReducer: deleted", () => {
  it.each([
    ["a", "bc"],
    ["b", "ac"],
    ["c", "ab"],
  ])("removes %s and leaves %s", (id, expected) => {
    expect(ids(tasksReducer(abc, { type: "deleted", id }))).toBe(expected);
  });

  it("removes only one of two tasks with the same text", () => {
    const twins: TaskList = [
      { id: "1", text: "Same", done: false },
      { id: "2", text: "Same", done: false },
    ];
    expect(ids(tasksReducer(twins, { type: "deleted", id: "2" }))).toBe("1");
  });
});

describe("tasksReducer: moved", () => {
  it.each([
    ["a", 2, "bca"],
    ["a", 1, "bac"],
    ["c", 0, "cab"],
    ["b", 0, "bac"],
    ["b", 2, "acb"],
  ])("moves %s to index %i: %s", (id, toIndex, expected) => {
    expect(ids(tasksReducer(abc, { type: "moved", id, toIndex }))).toBe(expected);
  });

  it.each([
    ["a", -5, "abc"],
    ["a", 99, "bca"],
    ["c", 1.9, "acb"],
  ])("clamps and truncates the target index (%s to %d: %s)", (id, toIndex, expected) => {
    expect(ids(tasksReducer(abc, { type: "moved", id, toIndex }))).toBe(expected);
  });

  it("returns the same list when the task does not move", () => {
    expect(tasksReducer(abc, { type: "moved", id: "b", toIndex: 1 })).toBe(abc);
    expect(tasksReducer(abc, { type: "moved", id: "a", toIndex: Number.NaN })).toBe(abc);
  });

  it("keeps every task exactly once", () => {
    const next = tasksReducer(abc, { type: "moved", id: "a", toIndex: 2 });
    expect([...next].sort((x, y) => x.id.localeCompare(y.id))).toEqual(abc);
  });
});

describe("tasksReducer: purity", () => {
  const actions: TaskAction[] = [
    { type: "added", id: "d", text: "Delta" },
    { type: "toggled", id: "a" },
    { type: "edited", id: "a", text: "Other" },
    { type: "deleted", id: "a" },
    { type: "moved", id: "a", toIndex: 2 },
  ];

  it.each(actions)("$type does not mutate a frozen state and is repeatable", (action) => {
    const first = tasksReducer(abc, action);
    const second = tasksReducer(abc, action);
    expect(first).not.toBe(abc);
    expect(second).toEqual(first);
    expect(ids(abc)).toBe("abc");
  });

  const unknownId: TaskAction[] = [
    { type: "toggled", id: "zz" },
    { type: "edited", id: "zz", text: "Other" },
    { type: "deleted", id: "zz" },
    { type: "moved", id: "zz", toIndex: 0 },
  ];

  it.each(unknownId)("$type on an unknown id returns the same list", (action) => {
    expect(tasksReducer(abc, action)).toBe(abc);
  });

  it("handles the empty list", () => {
    const empty: TaskList = [];
    expect(tasksReducer(empty, { type: "deleted", id: "a" })).toBe(empty);
    expect(tasksReducer(empty, { type: "moved", id: "a", toIndex: 0 })).toBe(empty);
    expect(tasksReducer(empty, { type: "added", id: "a", text: "First" })).toHaveLength(1);
  });
});
