import { tasksReducer } from "./tasks.ts";
import type { TaskAction, TaskList } from "./tasks.ts";

export const HISTORY_LIMIT = 100;

export interface History {
  readonly past: readonly TaskList[];
  readonly present: TaskList;
  readonly future: readonly TaskList[];
}

export type HistoryAction = TaskAction | { readonly type: "undone" } | { readonly type: "redone" };

export function createHistory(present: TaskList): History {
  return { past: [], present, future: [] };
}

/**
 * Wraps tasksReducer with undo and redo. An action that changes nothing
 * adds no step; a new change clears the redo stack; the oldest steps are
 * dropped beyond HISTORY_LIMIT.
 */
export function historyReducer(state: History, action: HistoryAction): History {
  switch (action.type) {
    case "undone": {
      const previous = state.past.at(-1);
      if (previous === undefined) return state;
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
      };
    }
    case "redone": {
      const [next, ...future] = state.future;
      if (next === undefined) return state;
      return { past: [...state.past, state.present], present: next, future };
    }
    default: {
      const present = tasksReducer(state.present, action);
      if (present === state.present) return state;
      return {
        past: [...state.past, state.present].slice(-HISTORY_LIMIT),
        present,
        future: [],
      };
    }
  }
}
