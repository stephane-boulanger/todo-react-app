import type { TaskList } from "./tasks.ts";

export const STATUS_FILTERS = ["all", "active", "completed"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export interface Filter {
  readonly status: StatusFilter;
  readonly query: string;
}

/** Lower case, without accents, so "cafe" finds "Café". */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Tasks matching the status and every word of the query, in their original order.
 * A word is looked for in the text and in the tags written as "#tag".
 */
export function filterTasks(tasks: TaskList, filter: Filter): TaskList {
  const words = foldText(filter.query).split(/\s+/).filter(Boolean);
  return tasks.filter((task) => {
    if (filter.status === "active" && task.done) return false;
    if (filter.status === "completed" && !task.done) return false;
    const text = foldText([task.text, ...task.tags.map((tag) => `#${tag}`)].join(" "));
    return words.every((word) => text.includes(word));
  });
}

/**
 * Index to give to a "moved" action so that the task lands at visibleIndex
 * of the filtered list. The index is clamped to the filtered list.
 * Returns undefined when the task is not visible or would not move.
 */
export function moveTargetIndex(
  tasks: TaskList,
  visible: TaskList,
  id: string,
  visibleIndex: number,
): number | undefined {
  const from = visible.findIndex((task) => task.id === id);
  const to = Math.min(Math.max(Math.trunc(visibleIndex), 0), visible.length - 1);
  const target = visible[to];
  if (from === -1 || target === undefined || to === from) return undefined;
  return tasks.findIndex((task) => task.id === target.id);
}

export function countActive(tasks: TaskList): number {
  return tasks.filter((task) => !task.done).length;
}

/** Local calendar day of a date, as YYYY-MM-DD. */
export function toIsoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${month}-${day}`;
}

/** A task is overdue when it is not done and its due day is before today. */
export function isOverdue(task: { done: boolean; due: string | null }, today: string): boolean {
  return !task.done && task.due !== null && task.due < today;
}
