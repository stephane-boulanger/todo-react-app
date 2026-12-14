import type { History, HistoryAction } from "./history.ts";

/**
 * Sentence read by screen readers after an action, from the state before
 * and after it. Empty when there is nothing to say.
 */
export function describeChange(action: HistoryAction, before: History, after: History): string {
  if (action.type === "undone") return after === before ? "Nothing to undo." : "Undone.";
  if (action.type === "redone") return after === before ? "Nothing to redo." : "Redone.";
  if (after === before) return "";

  const task =
    after.present.find((item) => item.id === action.id) ??
    before.present.find((item) => item.id === action.id);
  if (task === undefined) return "";

  switch (action.type) {
    case "added":
      return `Added: ${task.text}.`;
    case "toggled":
      return task.done ? `Completed: ${task.text}.` : `Not completed: ${task.text}.`;
    case "edited":
      return `Renamed to: ${task.text}.`;
    case "prioritySet":
      return `${task.text}: ${task.priority} priority.`;
    case "dueSet":
      return task.due === null ? `${task.text}: no due date.` : `${task.text}: due ${task.due}.`;
    case "deleted":
      return `Deleted: ${task.text}.`;
    case "moved": {
      const position = after.present.findIndex((item) => item.id === task.id) + 1;
      return `${task.text}: position ${String(position)} of ${String(after.present.length)}.`;
    }
  }
}
