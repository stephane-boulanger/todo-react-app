import { isIsoDay, isPriority, normalizeTags, normalizeText } from "./tasks.ts";
import type { Task, TaskList } from "./tasks.ts";

export const STORAGE_KEY = "todo-react-app:tasks";
export const UNREADABLE_KEY = "todo-react-app:tasks:unreadable";
export const SCHEMA_VERSION = 3;

/**
 * Stored shapes:
 * - version 1 (2026-12, first releases): a bare array of { id, text, done? }.
 * - version 2: { version: 2, tasks: [{ id, text, done, priority, due }] }.
 * - version 3: version 2 plus tags on each task.
 */
export interface StoredTasks {
  readonly version: typeof SCHEMA_VERSION;
  readonly tasks: TaskList;
}

function toTask(value: unknown): Task | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { id, text, done, priority, due, tags } = value as Record<string, unknown>;
  if (typeof id !== "string" || typeof text !== "string") return undefined;
  const normalized = normalizeText(text);
  if (normalized === "") return undefined;
  return {
    id,
    text: normalized,
    done: done === true,
    priority: isPriority(priority) ? priority : "normal",
    due: isIsoDay(due) ? due : null,
    tags: Array.isArray(tags) ? normalizeTags(tags) : [],
  };
}

function toTasks(items: readonly unknown[]): TaskList {
  const seen = new Set<string>();
  const tasks: Task[] = [];
  for (const item of items) {
    const task = toTask(item);
    if (task === undefined || seen.has(task.id)) continue;
    seen.add(task.id);
    tasks.push(task);
  }
  return tasks;
}

/**
 * Turns any parsed stored value into the current task list.
 * Returns undefined when the value is not a known version (including a
 * version written by a newer release), so the caller can keep it aside.
 * Inside a known version, unreadable items are dropped one by one.
 */
export function migrate(value: unknown): TaskList | undefined {
  if (Array.isArray(value)) return toTasks(value); // version 1
  if (typeof value !== "object" || value === null) return undefined;
  const { version, tasks } = value as Record<string, unknown>;
  // Versions 2 and 3 share one reader: a field missing from the older one gets its default.
  if ((version !== 2 && version !== SCHEMA_VERSION) || !Array.isArray(tasks)) return undefined;
  return toTasks(tasks);
}

export function serialize(tasks: TaskList): string {
  const stored: StoredTasks = { version: SCHEMA_VERSION, tasks };
  return JSON.stringify(stored);
}

function parse(raw: string): TaskList | undefined {
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

/**
 * Storage that is unavailable (private mode, quota) gives an empty list.
 * A value that cannot be read is copied to UNREADABLE_KEY before the app
 * overwrites it, so nothing is destroyed silently.
 */
export function loadTasks(): TaskList {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [];
    const tasks = parse(raw);
    if (tasks !== undefined) return tasks;
    localStorage.setItem(UNREADABLE_KEY, raw);
    return [];
  } catch {
    return [];
  }
}

export function saveTasks(tasks: TaskList): void {
  try {
    localStorage.setItem(STORAGE_KEY, serialize(tasks));
  } catch {
    // The list still works for the current session.
  }
}
