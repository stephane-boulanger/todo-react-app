import { isIsoDay, normalizeTags, normalizeText } from "./tasks.ts";
import type { Priority } from "./tasks.ts";

export interface QuickEntry {
  readonly text: string;
  readonly priority: Priority;
  readonly due: string | null;
  readonly tags: readonly string[];
}

// A Map, not an object: looking up a typed word such as "constructor" in an object
// would find the property inherited from Object.prototype.
const PRIORITY_MARKS: ReadonlyMap<string, Priority> = new Map([
  ["!low", "low"],
  ["!normal", "normal"],
  ["!high", "high"],
]);

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Calendar arithmetic on YYYY-MM-DD, done in UTC so no time zone or DST can shift the day. */
export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/**
 * "today", "tomorrow", a weekday name or YYYY-MM-DD, in any case.
 * A weekday means its next occurrence strictly after today: "friday" typed on a Friday is next week.
 */
export function parseDateWord(word: string, today: string): string | undefined {
  const lower = word.toLowerCase();
  if (lower === "today") return today;
  if (lower === "tomorrow") return addDays(today, 1);
  if (isIsoDay(lower)) return lower;
  const weekday = WEEKDAYS.indexOf(lower);
  if (weekday === -1) return undefined;
  const current = new Date(`${today}T00:00:00Z`).getUTCDay();
  return addDays(today, (weekday - current + 7) % 7 || 7);
}

/**
 * Reads one line such as "Call the bank tomorrow !high #admin".
 *
 * - "!low", "!normal", "!high" anywhere set the priority; the last one wins.
 * - "#name" anywhere adds a tag when the name starts with a letter ("#42" stays text).
 *   Beyond ten tags, a further "#name" stays in the text, so the preview shows where it went.
 * - A date word is read only as the last remaining word, and only if some text is left before it,
 *   so "Watch Tomorrow Never Dies" and a task called just "Tomorrow" keep their words.
 * - A word starting with a backslash is kept as text without it: "\#admin", "\tomorrow".
 * - If nothing is left for the text, the whole line becomes the text: nothing typed is lost.
 */
export function parseQuickEntry(input: string, today: string): QuickEntry {
  const words: { readonly value: string; readonly literal: boolean }[] = [];
  const tags: string[] = [];
  let priority: Priority = "normal";

  for (const token of input.trim().split(/\s+/).filter(Boolean)) {
    const mark = PRIORITY_MARKS.get(token.toLowerCase());
    if (token.startsWith("\\") && token.length > 1) {
      words.push({ value: token.slice(1), literal: true });
    } else if (mark !== undefined) {
      priority = mark;
    } else if (token.startsWith("#") && normalizeTags([...tags, token.slice(1)]).length > tags.length) {
      tags.push(...normalizeTags([token.slice(1)]));
    } else if (token.startsWith("#") && tags.includes(token.slice(1).toLowerCase())) {
      // A tag typed twice is dropped, not turned into text.
    } else {
      words.push({ value: token, literal: false });
    }
  }

  let due: string | null = null;
  const last = words.at(-1);
  if (last !== undefined && !last.literal && words.length > 1) {
    due = parseDateWord(last.value, today) ?? null;
    if (due !== null) words.pop();
  }

  const text = normalizeText(words.map((word) => word.value).join(" "));
  if (text === "") return { text: normalizeText(input), priority: "normal", due: null, tags: [] };
  return { text, priority, due, tags };
}
