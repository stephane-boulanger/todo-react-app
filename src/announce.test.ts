import { describe, expect, it } from "vitest";
import { describeChange } from "./announce.ts";
import { createHistory, historyReducer } from "./history.ts";
import type { HistoryAction } from "./history.ts";

const base = [
  { type: "added", id: "a", text: "Alpha" },
  { type: "added", id: "b", text: "Bravo", due: "2027-01-15" },
  { type: "added", id: "c", text: "Charlie" },
  { type: "toggled", id: "c" },
].reduce<ReturnType<typeof createHistory>>(
  (state, action) => historyReducer(state, action as HistoryAction),
  createHistory([]),
);

const say = (action: HistoryAction, before = base) =>
  describeChange(action, before, historyReducer(before, action));

describe("describeChange", () => {
  it.each([
    [{ type: "added", id: "d", text: " Delta " }, "Added: Delta."],
    [{ type: "toggled", id: "a" }, "Completed: Alpha."],
    [{ type: "toggled", id: "c" }, "Not completed: Charlie."],
    [{ type: "edited", id: "a", text: "Alfa" }, "Renamed to: Alfa."],
    [{ type: "prioritySet", id: "a", priority: "high" }, "Alpha: high priority."],
    [{ type: "dueSet", id: "a", due: "2027-02-01" }, "Alpha: due 2027-02-01."],
    [{ type: "dueSet", id: "b", due: null }, "Bravo: no due date."],
    [{ type: "deleted", id: "b" }, "Deleted: Bravo."],
    [{ type: "moved", id: "a", toIndex: 2 }, "Alpha: position 3 of 3."],
    [{ type: "moved", id: "c", toIndex: 0 }, "Charlie: position 1 of 3."],
    [{ type: "undone" }, "Undone."],
  ] as [HistoryAction, string][])("%j: %s", (action, expected) => {
    expect(say(action)).toBe(expected);
  });

  it("says when there is nothing to undo or redo", () => {
    expect(say({ type: "undone" }, createHistory([]))).toBe("Nothing to undo.");
    expect(say({ type: "redone" })).toBe("Nothing to redo.");
    expect(say({ type: "redone" }, historyReducer(base, { type: "undone" }))).toBe("Redone.");
  });

  it.each([
    { type: "added", id: "d", text: "   " },
    { type: "toggled", id: "zz" },
    { type: "edited", id: "a", text: "Alpha" },
    { type: "moved", id: "a", toIndex: 0 },
    { type: "deleted", id: "zz" },
  ] as HistoryAction[])("says nothing when %j changes nothing", (action) => {
    expect(say(action)).toBe("");
  });
});
