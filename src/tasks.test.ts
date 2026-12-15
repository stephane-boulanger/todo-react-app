import { describe, expect, it } from "vitest";
import {
  MAX_TAGS,
  MAX_TEXT_LENGTH,
  isIsoDay,
  isPriority,
  isTagName,
  normalizeTags,
  normalizeText,
  tasksReducer,
} from "./tasks.ts";
import type { Task, TaskAction, TaskList } from "./tasks.ts";

const task = (id: string, text: string, rest: Partial<Task> = {}): Task =>
  Object.freeze({ id, text, done: false, priority: "normal", due: null, tags: [], ...rest });

const abc: TaskList = Object.freeze([
  task("a", "Alpha"),
  task("b", "Bravo", { done: true, priority: "high", due: "2026-12-31" }),
  task("c", "Charlie"),
]);

const ids = (tasks: TaskList) => tasks.map((item) => item.id).join("");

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

  it.each([
    ["an emoji made of several code points", "👩‍💻"],
    ["a letter with a combining accent", "e\u0301"],
    ["a flag", "🇫🇷"],
  ])("keeps %s whole at the limit", (_, character) => {
    const text = normalizeText("x".repeat(MAX_TEXT_LENGTH - 1) + character + "tail");
    expect(text).toBe("x".repeat(MAX_TEXT_LENGTH - 1) + character);
    expect(normalizeText(character.repeat(MAX_TEXT_LENGTH + 5))).toBe(
      character.repeat(MAX_TEXT_LENGTH),
    );
  });

  it("leaves no trailing space after the cut", () => {
    const text = normalizeText("x".repeat(MAX_TEXT_LENGTH - 1) + " y");
    expect(text).toBe("x".repeat(MAX_TEXT_LENGTH - 1));
  });
});

describe("tasksReducer: added", () => {
  it("appends a new, not done task with normalized text", () => {
    const next = tasksReducer(abc, { type: "added", id: "d", text: "  Delta " });
    expect(next).toEqual([...abc, task("d", "Delta")]);
  });

  it("takes the priority, due day and tags of a quick entry", () => {
    const next = tasksReducer(abc, {
      type: "added",
      id: "d",
      text: "Delta",
      priority: "high",
      due: "2027-01-15",
      tags: ["Admin", "admin", "42", "home"],
    });
    expect(next[3]).toEqual(
      task("d", "Delta", { priority: "high", due: "2027-01-15", tags: ["admin", "home"] }),
    );
  });

  it("falls back to defaults for an invalid priority or due day", () => {
    const action = {
      type: "added",
      id: "d",
      text: "Delta",
      priority: "urgent",
      due: "2026-02-30",
    } as unknown as TaskAction;
    expect(tasksReducer(abc, action)[3]).toEqual(task("d", "Delta"));
  });

  it.each(["", "   ", "\n\t"])("ignores blank text %j", (text) => {
    expect(tasksReducer(abc, { type: "added", id: "d", text })).toBe(abc);
  });

  it("ignores an id that already exists", () => {
    expect(tasksReducer(abc, { type: "added", id: "a", text: "Again" })).toBe(abc);
  });

  it("accepts two tasks with the same text", () => {
    const next = tasksReducer(abc, { type: "added", id: "d", text: "Alpha" });
    expect(next.map((item) => item.text)).toEqual(["Alpha", "Bravo", "Charlie", "Alpha"]);
  });
});

describe("tasksReducer: toggled", () => {
  it("flips only the targeted task, both ways", () => {
    const once = tasksReducer(abc, { type: "toggled", id: "a" });
    expect(once.map((item) => item.done)).toEqual([true, true, false]);
    const twice = tasksReducer(once, { type: "toggled", id: "a" });
    expect(twice).toEqual(abc);
  });

  it("keeps untouched tasks by reference", () => {
    const next = tasksReducer(abc, { type: "toggled", id: "a" });
    expect(next[1]).toBe(abc[1]);
  });
});

describe("tasksReducer: edited", () => {
  it("replaces the text with its normalized form and keeps the other fields", () => {
    const next = tasksReducer(abc, { type: "edited", id: "b", text: " Beta " });
    expect(next[1]).toEqual({ ...abc[1], text: "Beta" });
  });

  it("ignores blank text", () => {
    expect(tasksReducer(abc, { type: "edited", id: "b", text: "  " })).toBe(abc);
  });

  it("ignores an unchanged text", () => {
    expect(tasksReducer(abc, { type: "edited", id: "b", text: "Bravo " })).toBe(abc);
  });
});

describe("tasksReducer: prioritySet", () => {
  it("changes only the priority of the targeted task", () => {
    const next = tasksReducer(abc, { type: "prioritySet", id: "a", priority: "low" });
    expect(next[0]).toEqual({ ...abc[0], priority: "low" });
    expect(next[1]).toBe(abc[1]);
  });

  it("ignores the current priority", () => {
    expect(tasksReducer(abc, { type: "prioritySet", id: "b", priority: "high" })).toBe(abc);
  });

  it("ignores a value that is not a priority", () => {
    const action = { type: "prioritySet", id: "a", priority: "urgent" } as unknown as TaskAction;
    expect(tasksReducer(abc, action)).toBe(abc);
  });
});

describe("tasksReducer: dueSet", () => {
  it("sets and clears the due day", () => {
    const set = tasksReducer(abc, { type: "dueSet", id: "a", due: "2027-01-15" });
    expect(set[0]?.due).toBe("2027-01-15");
    const cleared = tasksReducer(set, { type: "dueSet", id: "a", due: null });
    expect(cleared[0]?.due).toBeNull();
  });

  it.each(["tomorrow", "2026-02-30", "2026-13-01", "26-01-01", "2026-1-1", ""])(
    "ignores the invalid day %j",
    (due) => {
      expect(tasksReducer(abc, { type: "dueSet", id: "a", due })).toBe(abc);
    },
  );

  it("ignores the current due day", () => {
    expect(tasksReducer(abc, { type: "dueSet", id: "b", due: "2026-12-31" })).toBe(abc);
    expect(tasksReducer(abc, { type: "dueSet", id: "a", due: null })).toBe(abc);
  });
});

describe("isIsoDay and isPriority", () => {
  it.each(["2026-12-14", "2028-02-29", "0001-01-01"])("accepts %s", (value) => {
    expect(isIsoDay(value)).toBe(true);
  });

  it.each(["2027-02-29", "2026-00-10", "2026-12-32", "2026-12-14T10:00", 20261214, null])(
    "rejects %j",
    (value) => {
      expect(isIsoDay(value)).toBe(false);
    },
  );

  it("knows the three priorities only", () => {
    expect(["low", "normal", "high", "urgent", 1, null].map(isPriority)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
  });
});

describe("tags", () => {
  it.each(["admin", "q4-budget", "été", "a", "a_b", "x".repeat(30)])("accepts %s", (value) => {
    expect(isTagName(value)).toBe(true);
  });

  it.each(["", "42", "-x", "a b", "#admin", "a.b", "x".repeat(31), 7, null])(
    "rejects %j",
    (value) => {
      expect(isTagName(value)).toBe(false);
    },
  );

  it("lower-cases, removes duplicates and invalid names, keeps the order", () => {
    expect(normalizeTags(["Home", "admin", "HOME", "42", null, "Admin"])).toEqual(["home", "admin"]);
  });

  it("is stable: normalizing its own result changes nothing", () => {
    const once = normalizeTags(["İzmir", "Été", "ADMIN", "ǅ"]);
    expect(once).toEqual(["été", "admin", "ǆ"]);
    expect(normalizeTags(once)).toEqual(once);
  });

  it("keeps MAX_TAGS tags at most", () => {
    const many = Array.from({ length: MAX_TAGS + 3 }, (_, index) => `t${String(index)}`);
    expect(normalizeTags(many)).toEqual(many.slice(0, MAX_TAGS));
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
    const twins: TaskList = [task("1", "Same"), task("2", "Same")];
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
    ["c", -0.5, "cab"],
  ])("clamps and truncates the target index (%s to %d: %s)", (id, toIndex, expected) => {
    expect(ids(tasksReducer(abc, { type: "moved", id, toIndex }))).toBe(expected);
  });

  it("returns the same list when the task does not move", () => {
    expect(tasksReducer(abc, { type: "moved", id: "b", toIndex: 1 })).toBe(abc);
    expect(tasksReducer(abc, { type: "moved", id: "a", toIndex: Number.NaN })).toBe(abc);
  });

  it.each([Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])("ignores %d as a target", (toIndex) => {
    expect(tasksReducer(abc, { type: "moved", id: "b", toIndex })).toBe(abc);
  });

  it("cannot move the only task of a list", () => {
    const one: TaskList = [task("a", "Alpha")];
    for (const toIndex of [-1, 0, 1, 5]) {
      expect(tasksReducer(one, { type: "moved", id: "a", toIndex })).toBe(one);
    }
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
    { type: "prioritySet", id: "a", priority: "high" },
    { type: "dueSet", id: "a", due: "2027-01-01" },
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
    { type: "prioritySet", id: "zz", priority: "high" },
    { type: "dueSet", id: "zz", due: "2027-01-01" },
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
