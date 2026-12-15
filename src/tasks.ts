export const MAX_TEXT_LENGTH = 200;

export const PRIORITIES = ["low", "normal", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Task {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
  readonly priority: Priority;
  /** Calendar day as YYYY-MM-DD, or null when the task has no due date. */
  readonly due: string | null;
  /** Lower-case tag names without the leading "#", each one once. */
  readonly tags: readonly string[];
}

export type TaskList = readonly Task[];

// Ids are created by the caller, so the reducer stays a pure function of (state, action).
export type TaskAction =
  | {
      readonly type: "added";
      readonly id: string;
      readonly text: string;
      readonly priority?: Priority;
      readonly due?: string | null;
      readonly tags?: readonly string[];
    }
  | { readonly type: "toggled"; readonly id: string }
  | { readonly type: "edited"; readonly id: string; readonly text: string }
  | { readonly type: "prioritySet"; readonly id: string; readonly priority: Priority }
  | { readonly type: "dueSet"; readonly id: string; readonly due: string | null }
  | { readonly type: "deleted"; readonly id: string }
  | { readonly type: "moved"; readonly id: string; readonly toIndex: number };

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * Trims, then keeps MAX_TEXT_LENGTH characters at most. A character is what
 * the reader sees (a grapheme): "é" written as e + combining accent, or an
 * emoji made of several code points, counts as one and is never cut in two.
 */
export function normalizeText(text: string): string {
  let kept = "";
  let count = 0;
  for (const { segment } of graphemes.segment(text.trim())) {
    if (count === MAX_TEXT_LENGTH) break;
    kept += segment;
    count += 1;
  }
  return kept.trimEnd();
}

export function isPriority(value: unknown): value is Priority {
  return PRIORITIES.some((priority) => priority === value);
}

/** True for a real calendar day written YYYY-MM-DD (2026-02-30 is rejected). */
export function isIsoDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const MAX_TAGS = 10;
const TAG_NAME = /^\p{L}[\p{L}\p{N}_-]{0,29}$/u;

/** A tag name starts with a letter: "admin", "q4-budget". "42" is not a tag. */
export function isTagName(value: unknown): value is string {
  return typeof value === "string" && TAG_NAME.test(value);
}

/**
 * Valid tag names in lower case, each one once, MAX_TAGS at most.
 * A name is checked after lower-casing, so the result is stable: normalizing it again changes nothing
 * (lower-casing "İ" adds a combining mark, which is not allowed in a name).
 */
export function normalizeTags(values: readonly unknown[]): readonly string[] {
  const tags: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const tag = value.toLowerCase();
    if (isTagName(tag) && !tags.includes(tag)) tags.push(tag);
  }
  return tags.slice(0, MAX_TAGS);
}

function update(state: TaskList, id: string, change: (task: Task) => Task): TaskList {
  const current = state.find((task) => task.id === id);
  if (current === undefined) return state;
  const next = change(current);
  return next === current ? state : state.map((task) => (task === current ? next : task));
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
      return [
        ...state,
        {
          id: action.id,
          text,
          done: false,
          priority: isPriority(action.priority) ? action.priority : "normal",
          due: isIsoDay(action.due) ? action.due : null,
          tags: normalizeTags(action.tags ?? []),
        },
      ];
    }
    case "toggled":
      return update(state, action.id, (task) => ({ ...task, done: !task.done }));
    case "edited": {
      const text = normalizeText(action.text);
      return update(state, action.id, (task) =>
        text === "" || text === task.text ? task : { ...task, text },
      );
    }
    case "prioritySet":
      return update(state, action.id, (task) =>
        !isPriority(action.priority) || action.priority === task.priority
          ? task
          : { ...task, priority: action.priority },
      );
    case "dueSet": {
      const { due } = action;
      if (due !== null && !isIsoDay(due)) return state;
      return update(state, action.id, (task) => (due === task.due ? task : { ...task, due }));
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
