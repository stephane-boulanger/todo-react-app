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

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** The browser's localStorage, or undefined when access is refused (some private modes). */
export function browserStorage(): StorageLike | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

export interface TaskStore {
  /** Tasks read when the store was opened. */
  readonly initial: TaskList;
  /**
   * True when reading failed, or when the stored value could neither be
   * understood nor copied aside. The store then never writes, so what is
   * stored stays as it was.
   */
  readonly readOnly: boolean;
  save(tasks: TaskList): void;
}

/**
 * Reads the stored tasks once and returns the way to save them.
 *
 * - No storage, or one that refuses writes (private mode, quota): the app works for the session.
 * - A read that throws: the store is read-only, since what is stored is unknown.
 * - A value that cannot be read is first copied to UNREADABLE_KEY. If that copy
 *   fails too (quota), the store becomes read-only instead of overwriting the value.
 */
export function openTaskStore(storage: StorageLike | undefined): TaskStore {
  let initial: TaskList = [];
  let readOnly = false;
  try {
    const raw = storage?.getItem(STORAGE_KEY) ?? null;
    const tasks = raw === null ? [] : parse(raw);
    if (tasks !== undefined) {
      initial = tasks;
    } else if (raw !== null) {
      try {
        storage?.setItem(UNREADABLE_KEY, raw);
      } catch {
        readOnly = true;
      }
    }
  } catch {
    // Reading failed, so what is stored is unknown: do not write over it.
    readOnly = true;
  }

  return {
    initial,
    readOnly,
    save(tasks) {
      if (readOnly) return;
      try {
        storage?.setItem(STORAGE_KEY, serialize(tasks));
      } catch {
        // The list still works for the current session.
      }
    },
  };
}
