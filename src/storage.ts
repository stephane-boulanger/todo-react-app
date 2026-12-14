import type { Task, TaskList } from "./tasks.ts";

export const STORAGE_KEY = "todo-react-app:tasks";

function toTask(value: unknown): Task | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { id, text, done } = value as Record<string, unknown>;
  if (typeof id !== "string" || typeof text !== "string") return undefined;
  // Lists saved before tasks could be completed have no "done" field.
  return { id, text, done: done === true };
}

/** Keeps the readable tasks of a parsed stored value; anything else is dropped. */
export function parseTasks(value: unknown): TaskList {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const tasks: Task[] = [];
  for (const item of value) {
    const task = toTask(item);
    if (task === undefined || seen.has(task.id)) continue;
    seen.add(task.id);
    tasks.push(task);
  }
  return tasks;
}

// Storage that is unavailable (private mode, quota) or unreadable gives an empty list.
export function loadTasks(): TaskList {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === null ? [] : parseTasks(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveTasks(tasks: TaskList): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // The list still works for the current session.
  }
}
