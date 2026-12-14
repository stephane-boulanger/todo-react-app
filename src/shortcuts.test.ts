import { describe, expect, it } from "vitest";
import { matchShortcut } from "./shortcuts.ts";
import type { KeyPress } from "./shortcuts.ts";

const press = (key: string, modifiers: Partial<KeyPress> = {}): KeyPress => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...modifiers,
});

describe("matchShortcut", () => {
  it.each([
    [press("n"), "newTask"],
    [press("N", { shiftKey: true }), "newTask"],
    [press("/"), "search"],
    [press("?", { shiftKey: true }), "help"],
    [press("z", { ctrlKey: true }), "undo"],
    [press("z", { metaKey: true }), "undo"],
    [press("Z", { ctrlKey: true, shiftKey: true }), "redo"],
    [press("z", { metaKey: true, shiftKey: true }), "redo"],
    [press("y", { ctrlKey: true }), "redo"],
  ] as const)("%j is %s", (keyPress, expected) => {
    expect(matchShortcut(keyPress, false)).toBe(expected);
  });

  it.each([
    press("a"),
    press("z"),
    press("y"),
    press("Enter"),
    press("n", { ctrlKey: true }),
    press("n", { metaKey: true }),
    press("n", { altKey: true }),
    press("/", { ctrlKey: true }),
    press("z", { ctrlKey: true, altKey: true }),
    press("y", { ctrlKey: true, shiftKey: true }),
  ])("%j is not a shortcut", (keyPress) => {
    expect(matchShortcut(keyPress, false)).toBeUndefined();
  });

  it.each([press("n"), press("/"), press("?"), press("z", { ctrlKey: true }), press("y", { metaKey: true })])(
    "%j does nothing while typing in a text field",
    (keyPress) => {
      expect(matchShortcut(keyPress, true)).toBeUndefined();
    },
  );
});
