import { describe, expect, it } from "vitest";
import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  UNREADABLE_KEY,
  migrate,
  openTaskStore,
  serialize,
} from "./storage.ts";
import type { StorageLike } from "./storage.ts";
import { MAX_TEXT_LENGTH } from "./tasks.ts";
import type { TaskList } from "./tasks.ts";

const current: TaskList = [
  { id: "a", text: "Alpha", done: true, priority: "high", due: "2026-12-31", tags: ["admin"] },
  { id: "b", text: "Bravo", done: false, priority: "normal", due: null, tags: [] },
];

describe("migrate: version 1 (bare array)", () => {
  it("reads a list saved by the first release, without done", () => {
    expect(migrate([{ id: "a", text: "Alpha" }])).toEqual([
      { id: "a", text: "Alpha", done: false, priority: "normal", due: null, tags: [] },
    ]);
  });

  it("reads a list saved with done and keeps the order", () => {
    const saved = [
      { id: "a", text: "Alpha", done: true },
      { id: "b", text: "Bravo", done: false },
    ];
    expect(migrate(saved)).toEqual([
      { id: "a", text: "Alpha", done: true, priority: "normal", due: null, tags: [] },
      { id: "b", text: "Bravo", done: false, priority: "normal", due: null, tags: [] },
    ]);
  });

  it("reads an empty list", () => {
    expect(migrate([])).toEqual([]);
  });
});

describe("migrate: version 2 (no tags)", () => {
  it("adds an empty tag list and keeps the other fields", () => {
    const stored = {
      version: 2,
      tasks: [{ id: "a", text: "Alpha", done: true, priority: "high", due: "2026-12-31" }],
    };
    expect(migrate(stored)).toEqual([
      { id: "a", text: "Alpha", done: true, priority: "high", due: "2026-12-31", tags: [] },
    ]);
  });
});

describe("migrate: version 3", () => {
  it("round-trips what serialize writes", () => {
    expect(migrate(JSON.parse(serialize(current)))).toEqual(current);
  });

  it("writes the version number", () => {
    expect(JSON.parse(serialize(current))).toEqual({ version: SCHEMA_VERSION, tasks: current });
  });

  it("repairs fields with an invalid value", () => {
    const stored = {
      version: 3,
      tasks: [
        {
          id: "a",
          text: "  Alpha ",
          done: "yes",
          priority: "urgent",
          due: "2026-02-30",
          tags: ["Admin", 42, "admin", "a b"],
        },
        { id: "b", text: "Bravo", tags: "admin" },
      ],
    };
    expect(migrate(stored)).toEqual([
      { id: "a", text: "Alpha", done: false, priority: "normal", due: null, tags: ["admin"] },
      { id: "b", text: "Bravo", done: false, priority: "normal", due: null, tags: [] },
    ]);
  });

  it("cuts a text longer than the limit", () => {
    const stored = { version: 3, tasks: [{ id: "a", text: "x".repeat(5000) }] };
    expect(migrate(stored)?.[0]?.text).toHaveLength(MAX_TEXT_LENGTH);
  });

  it("drops unreadable items and keeps the others in order", () => {
    const stored = {
      version: 3,
      tasks: [
        current[0],
        null,
        "text",
        { id: 2, text: "Numeric id" },
        { id: "x" },
        { id: "y", text: "   " },
        current[1],
      ],
    };
    expect(migrate(stored)).toEqual(current);
  });

  it("keeps the first of two items with the same id", () => {
    const stored = {
      version: 3,
      tasks: [
        { id: "a", text: "First" },
        { id: "a", text: "Second" },
      ],
    };
    expect(migrate(stored)?.map((task) => task.text)).toEqual(["First"]);
  });

  it("does not keep extra fields", () => {
    const stored = { version: 3, tasks: [{ ...current[1], admin: true }] };
    expect(migrate(stored)).toEqual([current[1]]);
  });
});

describe("migrate: unknown shapes", () => {
  it.each([
    null,
    undefined,
    42,
    "tasks",
    {},
    { tasks: [] },
    { version: 3 },
    { version: 3, tasks: "none" },
    { version: "3", tasks: [] },
    { version: 1, tasks: [] },
    { version: 0, tasks: [] },
    { version: 4, tasks: [] },
    { version: 99, tasks: [{ id: "a", text: "From a newer release" }] },
  ])("gives undefined for %j", (value) => {
    expect(migrate(value)).toBeUndefined();
  });
});

/** In-memory storage; "refuse" makes setItem throw for the chosen keys, like a full quota. */
function fakeStorage(entries: Record<string, string>, refuse: (key: string) => boolean = () => false) {
  const data = new Map(Object.entries(entries));
  const storage: StorageLike = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (refuse(key)) throw new DOMException("full", "QuotaExceededError");
      data.set(key, value);
    },
  };
  return { storage, data };
}

describe("openTaskStore", () => {
  const future = JSON.stringify({ version: 99, tasks: [{ id: "n", text: "From a newer release" }] });

  it("starts empty when nothing is stored, and saves", () => {
    const { storage, data } = fakeStorage({});
    const store = openTaskStore(storage);
    expect(store.initial).toEqual([]);
    expect(store.readOnly).toBe(false);
    store.save(current);
    expect(data.get(STORAGE_KEY)).toBe(serialize(current));
  });

  it("reads a stored list of an older version", () => {
    const { storage } = fakeStorage({ [STORAGE_KEY]: JSON.stringify([{ id: "a", text: "Alpha" }]) });
    expect(openTaskStore(storage).initial.map((task) => task.text)).toEqual(["Alpha"]);
  });

  it.each([future, '{"version":2,"tasks":[', "42"])(
    "copies the unreadable value %j aside before anything is saved",
    (raw) => {
      const { storage, data } = fakeStorage({ [STORAGE_KEY]: raw });
      const store = openTaskStore(storage);
      expect(store.initial).toEqual([]);
      expect(store.readOnly).toBe(false);
      expect(data.get(UNREADABLE_KEY)).toBe(raw);
      store.save(current);
      expect(data.get(STORAGE_KEY)).toBe(serialize(current));
      expect(data.get(UNREADABLE_KEY)).toBe(raw);
    },
  );

  it("never overwrites an unreadable value that could not be copied aside", () => {
    const { storage, data } = fakeStorage({ [STORAGE_KEY]: future }, (key) => key === UNREADABLE_KEY);
    const store = openTaskStore(storage);
    expect(store.initial).toEqual([]);
    expect(store.readOnly).toBe(true);
    store.save([]);
    store.save(current);
    expect(data.get(STORAGE_KEY)).toBe(future);
    expect(data.has(UNREADABLE_KEY)).toBe(false);
    // Opening again (a reload) finds the same value and stays read-only.
    expect(openTaskStore(storage).readOnly).toBe(true);
    expect(data.get(STORAGE_KEY)).toBe(future);
  });

  it("works for the session when every write is refused", () => {
    const { storage, data } = fakeStorage({ [STORAGE_KEY]: serialize(current) }, () => true);
    const store = openTaskStore(storage);
    expect(store.initial).toEqual(current);
    expect(() => {
      store.save([]);
    }).not.toThrow();
    expect(data.get(STORAGE_KEY)).toBe(serialize(current));
  });

  it("does not write when reading throws, even if writing would work", () => {
    const written: string[] = [];
    const storage: StorageLike = {
      getItem: () => {
        throw new DOMException("denied", "SecurityError");
      },
      setItem: (key) => {
        written.push(key);
      },
    };
    const store = openTaskStore(storage);
    expect(store.initial).toEqual([]);
    expect(store.readOnly).toBe(true);
    store.save(current);
    expect(written).toEqual([]);
  });

  it("works for the session without storage", () => {
    const store = openTaskStore(undefined);
    expect(store.initial).toEqual([]);
    expect(store.readOnly).toBe(false);
    expect(() => {
      store.save(current);
    }).not.toThrow();
  });
});
