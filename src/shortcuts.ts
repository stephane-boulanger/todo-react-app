export type ShortcutId = "newTask" | "search" | "undo" | "redo" | "help";

export interface ShortcutHelp {
  readonly keys: readonly string[];
  readonly description: string;
}

/** Shown in the in-app help. The first five are the ones matchShortcut recognises. */
export const SHORTCUT_HELP: readonly ShortcutHelp[] = [
  { keys: ["N"], description: "Write a new task" },
  { keys: ["/"], description: "Search" },
  { keys: ["Ctrl or ⌘", "Z"], description: "Undo" },
  { keys: ["Ctrl or ⌘", "Shift", "Z"], description: "Redo (also Ctrl or ⌘ + Y)" },
  { keys: ["?"], description: "Show this list" },
  { keys: ["Enter"], description: "In a text field: add the task or save the edit" },
  { keys: ["Esc"], description: "While editing: cancel. In this list: close" },
  { keys: ["↑", "↓"], description: "On a task's move handle: move the task up or down" },
];

export interface KeyPress {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}

/**
 * Global shortcut for a key press, if any. Nothing is matched while the
 * focus is in a text field, so typing "n" or "/" and the field's own
 * undo keep working.
 */
export function matchShortcut(press: KeyPress, inTextField: boolean): ShortcutId | undefined {
  if (inTextField || press.altKey) return undefined;
  const key = press.key.toLowerCase();
  if (press.ctrlKey || press.metaKey) {
    if (key === "z") return press.shiftKey ? "redo" : "undo";
    if (key === "y" && !press.shiftKey) return "redo";
    return undefined;
  }
  if (key === "n") return "newTask";
  if (key === "/") return "search";
  if (key === "?") return "help";
  return undefined;
}
