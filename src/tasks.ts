export const MAX_TEXT_LENGTH = 200;

export interface Task {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
}

export type TaskList = readonly Task[];

// Ids are created by the caller, so the reducer stays a pure function of (state, action).
export type TaskAction =
  | { readonly type: "added"; readonly id: string; readonly text: string }
  | { readonly type: "toggled"; readonly id: string }
  | { readonly type: "edited"; readonly id: string; readonly text: string }
  | { readonly type: "deleted"; readonly id: string }
  | { readonly type: "moved"; readonly id: string; readonly toIndex: number };

/** Trims, then cuts to MAX_TEXT_LENGTH without splitting a surrogate pair. */
export function normalizeText(text: string): string {
  return Array.from(text.trim()).slice(0, MAX_TEXT_LENGTH).join("").trimEnd();
}

/**
 * Every action that would change nothing returns the same array,
 * so callers can compare by reference.
 */
export function tasksReducer(state: TaskList, action: TaskAction): TaskList {
  switch (action.type) {
    case "added": {
      const text = normalizeText(action.text);
      if (text === "" || state.some((task) => task.id === action.id)) return state;
      return [...state, { id: action.id, text, done: false }];
    }
    case "toggled":
      return state.some((task) => task.id === action.id)
        ? state.map((task) => (task.id === action.id ? { ...task, done: !task.done } : task))
        : state;
    case "edited": {
      const text = normalizeText(action.text);
      const current = state.find((task) => task.id === action.id);
      if (text === "" || current === undefined || current.text === text) return state;
      return state.map((task) => (task.id === action.id ? { ...task, text } : task));
    }
    case "deleted":
      return state.some((task) => task.id === action.id)
        ? state.filter((task) => task.id !== action.id)
        : state;
    case "moved": {
      const from = state.findIndex((task) => task.id === action.id);
      const task = state[from];
      if (task === undefined || !Number.isFinite(action.toIndex)) return state;
      const to = Math.min(Math.max(Math.trunc(action.toIndex), 0), state.length - 1);
      if (to === from) return state;
      const rest = state.filter((_, index) => index !== from);
      return [...rest.slice(0, to), task, ...rest.slice(to)];
    }
  }
}
