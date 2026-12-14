import { describe, expect, it } from "vitest";
import { HISTORY_LIMIT, createHistory, historyReducer } from "./history.ts";
import type { History, HistoryAction } from "./history.ts";

const add = (id: string): HistoryAction => ({ type: "added", id, text: `Task ${id}` });
const run = (state: History, ...actions: HistoryAction[]) => actions.reduce(historyReducer, state);
const ids = (state: History) => state.present.map((task) => task.id).join("");

const empty = createHistory([]);

describe("historyReducer", () => {
  it("starts with nothing to undo or redo", () => {
    expect(empty).toEqual({ past: [], present: [], future: [] });
    expect(historyReducer(empty, { type: "undone" })).toBe(empty);
    expect(historyReducer(empty, { type: "redone" })).toBe(empty);
  });

  it("undoes and redoes step by step", () => {
    const three = run(empty, add("a"), add("b"), add("c"));
    const back2 = run(three, { type: "undone" }, { type: "undone" });
    expect(ids(back2)).toBe("a");
    expect(ids(run(back2, { type: "redone" }))).toBe("ab");
    expect(ids(run(back2, { type: "redone" }, { type: "redone" }))).toBe("abc");
  });

  it("restores the exact previous list on undo", () => {
    const one = run(empty, add("a"));
    const toggled = run(one, { type: "toggled", id: "a" });
    expect(run(toggled, { type: "undone" }).present).toBe(one.present);
  });

  it("undoes every kind of change", () => {
    const base = run(empty, add("a"), add("b"));
    const changes: HistoryAction[] = [
      { type: "toggled", id: "a" },
      { type: "edited", id: "a", text: "Other" },
      { type: "prioritySet", id: "a", priority: "high" },
      { type: "dueSet", id: "a", due: "2027-01-01" },
      { type: "deleted", id: "a" },
      { type: "moved", id: "a", toIndex: 1 },
    ];
    for (const change of changes) {
      const changed = run(base, change);
      expect(changed.present).not.toBe(base.present);
      expect(run(changed, { type: "undone" }).present).toBe(base.present);
    }
  });

  it("clears the redo stack after a new change", () => {
    const state = run(empty, add("a"), add("b"), { type: "undone" }, add("c"));
    expect(ids(state)).toBe("ac");
    expect(state.future).toEqual([]);
    expect(historyReducer(state, { type: "redone" })).toBe(state);
  });

  it("adds no step for an action that changes nothing", () => {
    const one = run(empty, add("a"));
    expect(historyReducer(one, { type: "added", id: "b", text: "   " })).toBe(one);
    expect(historyReducer(one, { type: "deleted", id: "zz" })).toBe(one);
    const undone = run(one, { type: "undone" });
    expect(historyReducer(undone, { type: "deleted", id: "zz" }).future).toHaveLength(1);
  });

  it("keeps at most HISTORY_LIMIT steps and drops the oldest", () => {
    const actions = Array.from({ length: HISTORY_LIMIT + 5 }, (_, index) => add(String(index)));
    const full = run(empty, ...actions);
    expect(full.past).toHaveLength(HISTORY_LIMIT);
    const undoAll = Array.from({ length: HISTORY_LIMIT + 5 }, (): HistoryAction => ({ type: "undone" }));
    expect(run(full, ...undoAll).present).toHaveLength(5);
  });

  it("does not mutate the previous state", () => {
    const one = Object.freeze(run(empty, add("a")));
    Object.freeze(one.past);
    Object.freeze(one.future);
    expect(() => run(one, add("b"), { type: "undone" }, { type: "redone" })).not.toThrow();
  });
});
