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

/** Tasks matching the status and every word of the query, in their original order. */
export function filterTasks(tasks: TaskList, filter: Filter): TaskList {
  const words = foldText(filter.query).split(/\s+/).filter(Boolean);
  return tasks.filter((task) => {
    if (filter.status === "active" && task.done) return false;
    if (filter.status === "completed" && !task.done) return false;
    const text = foldText(task.text);
    return words.every((word) => text.includes(word));
  });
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
