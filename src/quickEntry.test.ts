import { describe, expect, it } from "vitest";
import { addDays, parseDateWord, parseQuickEntry } from "./quickEntry.ts";
import { MAX_TEXT_LENGTH, normalizeTags } from "./tasks.ts";

// A Monday.
const today = "2026-12-14";

type Expected = [text: string, priority: string, due: string | null, tags: string[]];

const cases: [input: string, expected: Expected][] = [
  // The example of the README.
  ["Call the bank tomorrow !high #admin", ["Call the bank", "high", "2026-12-15", ["admin"]]],
  // Plain text.
  ["Buy milk", ["Buy milk", "normal", null, []]],
  ["  Buy   milk  ", ["Buy milk", "normal", null, []]],
  // Priority: anywhere, any case, last one wins.
  ["!high Call the bank", ["Call the bank", "high", null, []]],
  ["Call !LOW the bank", ["Call the bank", "low", null, []]],
  ["Call the bank !low !high", ["Call the bank", "high", null, []]],
  ["Call the bank !high !normal", ["Call the bank", "normal", null, []]],
  // Not a priority mark.
  ["Wow! Call the bank", ["Wow! Call the bank", "normal", null, []]],
  ["Call the bank !urgent", ["Call the bank !urgent", "normal", null, []]],
  ["Call the bank !high!", ["Call the bank !high!", "normal", null, []]],
  ["Call the bank !", ["Call the bank !", "normal", null, []]],
  // Tags: anywhere, lower-cased, once each.
  ["#home Water the plants #Garden #home", ["Water the plants", "normal", null, ["home", "garden"]]],
  ["Plan #q4-budget review", ["Plan review", "normal", null, ["q4-budget"]]],
  ["Écrire à Zoë #été", ["Écrire à Zoë", "normal", null, ["été"]]],
  // Not a tag.
  ["Fix issue #42", ["Fix issue #42", "normal", null, []]],
  ["Learn C# basics", ["Learn C# basics", "normal", null, []]],
  ["Pick a # for the door", ["Pick a # for the door", "normal", null, []]],
  ["Reply to #admin, then rest", ["Reply to #admin, then rest", "normal", null, []]],
  // Date words: last word only, any case.
  ["Call the bank today", ["Call the bank", "normal", "2026-12-14", []]],
  ["Call the bank TOMORROW", ["Call the bank", "normal", "2026-12-15", []]],
  ["Call the bank friday", ["Call the bank", "normal", "2026-12-18", []]],
  ["Call the bank Sunday", ["Call the bank", "normal", "2026-12-20", []]],
  ["Call the bank monday", ["Call the bank", "normal", "2026-12-21", []]],
  ["Call the bank 2027-01-15", ["Call the bank", "normal", "2027-01-15", []]],
  // The date word may be followed by marks: they are removed first.
  ["Call the bank tomorrow #admin !high", ["Call the bank", "high", "2026-12-15", ["admin"]]],
  ["#admin !high Call the bank tomorrow", ["Call the bank", "high", "2026-12-15", ["admin"]]],
  // Ambiguous: a date word that is not last stays text.
  ["Watch Tomorrow Never Dies", ["Watch Tomorrow Never Dies", "normal", null, []]],
  ["Tomorrow call the bank", ["Tomorrow call the bank", "normal", null, []]],
  ["Plan today and tomorrow", ["Plan today and", "normal", "2026-12-15", []]],
  // Ambiguous: a date word alone is the task, not a date.
  ["Tomorrow", ["Tomorrow", "normal", null, []]],
  ["tomorrow !high", ["tomorrow", "high", null, []]],
  // Ambiguous: punctuation or an impossible day keeps the word as text.
  ["Call the bank tomorrow.", ["Call the bank tomorrow.", "normal", null, []]],
  ["Call the bank 2026-02-30", ["Call the bank 2026-02-30", "normal", null, []]],
  ["Call the bank 15/01/2027", ["Call the bank 15/01/2027", "normal", null, []]],
  ["Call the bank fri", ["Call the bank fri", "normal", null, []]],
  // Escaping with a backslash.
  ["Read \\tomorrow", ["Read tomorrow", "normal", null, []]],
  ["Search for \\#admin", ["Search for #admin", "normal", null, []]],
  ["Type \\!high", ["Type !high", "normal", null, []]],
  ["Read \\Tomorrow friday", ["Read Tomorrow", "normal", "2026-12-18", []]],
  ["Keep a lone \\ here", ["Keep a lone \\ here", "normal", null, []]],
  // Nothing left for the text: the whole line is the text.
  ["!high #admin", ["!high #admin", "normal", null, []]],
  ["#admin", ["#admin", "normal", null, []]],
  ["!low", ["!low", "normal", null, []]],
  // Words that are also property names of every JavaScript object stay text.
  ["Fix the constructor bug", ["Fix the constructor bug", "normal", null, []]],
  ["constructor", ["constructor", "normal", null, []]],
  ["Call toString then valueOf", ["Call toString then valueOf", "normal", null, []]],
  ["Remove __proto__ hasOwnProperty", ["Remove __proto__ hasOwnProperty", "normal", null, []]],
  // A name that is no longer valid once in lower case is text, in the preview and in the task.
  ["Pack #İzmir", ["Pack #İzmir", "normal", null, []]],
  // Ten tags at most: the eleventh stays in the text.
  [
    "Call #a #b #c #d #e #f #g #h #i #j #k",
    ["Call #k", "normal", null, ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]],
  ],
  ["Call #a #A #b", ["Call", "normal", null, ["a", "b"]]],
  // Empty input.
  ["", ["", "normal", null, []]],
  ["   ", ["", "normal", null, []]],
];

describe("parseQuickEntry", () => {
  it.each(cases)("%j", (input, [text, priority, due, tags]) => {
    expect(parseQuickEntry(input, today)).toEqual({ text, priority, due, tags });
  });

  it("cuts the text to the maximum length after removing the marks", () => {
    const entry = parseQuickEntry(`${"x".repeat(MAX_TEXT_LENGTH + 20)} tomorrow !high`, today);
    expect(entry.text).toHaveLength(MAX_TEXT_LENGTH);
    expect(entry).toMatchObject({ priority: "high", due: "2026-12-15" });
  });

  it("gives tags that the reducer keeps unchanged", () => {
    for (const [input] of cases) {
      const { tags } = parseQuickEntry(input, today);
      expect(normalizeTags(tags)).toEqual(tags);
    }
  });

  it("is a pure function of the line and of today", () => {
    expect(parseQuickEntry("Pay rent friday", "2026-12-18").due).toBe("2026-12-25");
    expect(parseQuickEntry("Pay rent friday", "2026-12-19").due).toBe("2026-12-25");
    expect(parseQuickEntry("Pay rent friday", "2026-12-17").due).toBe("2026-12-18");
  });
});

describe("parseDateWord", () => {
  it.each([
    ["monday", "2026-12-21"],
    ["tuesday", "2026-12-15"],
    ["wednesday", "2026-12-16"],
    ["thursday", "2026-12-17"],
    ["friday", "2026-12-18"],
    ["saturday", "2026-12-19"],
    ["sunday", "2026-12-20"],
  ])("%s after Monday 2026-12-14 is %s", (word, expected) => {
    expect(parseDateWord(word, today)).toBe(expected);
  });

  it.each(["yesterday", "next", "mon", "2026-13-01", "", "to-day"])("does not read %j", (word) => {
    expect(parseDateWord(word, today)).toBeUndefined();
  });
});

describe("addDays", () => {
  it.each([
    ["2026-12-31", 1, "2027-01-01"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2027-02-28", 1, "2027-03-01"],
    ["2026-03-28", 2, "2026-03-30"],
    ["2026-10-24", 2, "2026-10-26"],
    ["2026-12-14", 0, "2026-12-14"],
    ["2026-01-01", -1, "2025-12-31"],
  ])("%s + %i = %s", (day, count, expected) => {
    expect(addDays(day, count)).toBe(expected);
  });
});
