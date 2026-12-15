import "./App.css";
import { useEffect, useReducer, useRef, useState } from "react";
import { describeChange } from "./announce.ts";
import {
  STATUS_FILTERS,
  countActive,
  filterTasks,
  moveTargetIndex,
  toIsoDay,
} from "./filters.ts";
import type { StatusFilter } from "./filters.ts";
import { createHistory, historyReducer } from "./history.ts";
import type { HistoryAction } from "./history.ts";
import { QuickAdd } from "./QuickAdd.tsx";
import { matchShortcut } from "./shortcuts.ts";
import { ShortcutsDialog } from "./ShortcutsDialog.tsx";
import { browserStorage, openTaskStore } from "./storage.ts";
import { TaskItem } from "./TaskItem.tsx";
import { useReorder } from "./useReorder.ts";

function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input:not([type=checkbox]), textarea, select"))
  );
}

const CONTROLS = "button, input, select";

/** What a control of a task row does: the start of its label, "Edit task" in "Edit task: Call the bank". */
function controlRole(control: Element): string {
  return (control.getAttribute("aria-label") ?? "").split(":")[0] ?? "";
}

function App() {
  const [store] = useState(() => openTaskStore(browserStorage()));
  const [history, dispatch] = useReducer(historyReducer, store.initial, createHistory);
  const tasks = history.present;
  // Text of the live region. "count" makes two identical sentences in a row different,
  // otherwise a screen reader stays silent the second time.
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  const announce = (text: string) => {
    if (text !== "") setAnnouncement((previous) => ({ text, count: previous.count + 1 }));
  };
  // Where the focus goes after a deleted task leaves the page: a task id, or "new" for the entry field.
  const focusAfterDelete = useRef<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const newTaskRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDialogElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const redoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    store.save(tasks);
  }, [store, tasks]);

  useEffect(() => {
    const target = focusAfterDelete.current;
    if (target === null) return;
    focusAfterDelete.current = null;
    const row = document.querySelector(`[data-task-id="${CSS.escape(target)}"]`);
    (row?.querySelector<HTMLElement>(".deleteButton") ?? newTaskRef.current)?.focus();
  }, [tasks]);

  // Focus guard. The focused control can leave the page (a task hidden by the filter, an undone add)
  // or become disabled (Undo with nothing left to undo); the browser then drops the focus on <body>
  // and a keyboard user has to start again from the top. "lastFocus" remembers where the focus was:
  // the element, its row, and what the control does ("Edit task", "Done"...).
  const lastFocus = useRef<{ element: HTMLElement; row: number; role: string } | null>(null);
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const element = event.target;
      if (!(element instanceof HTMLElement)) return;
      const row = element.closest<HTMLElement>("[data-task-id]");
      lastFocus.current = {
        element,
        row: row === null ? -1 : Array.from(document.querySelectorAll("[data-task-id]")).indexOf(row),
        role: controlRole(element),
      };
    };
    // A press outside any control is the user leaving on purpose: the guard then has nothing to repair.
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || event.target.closest(`${CONTROLS}, label`) === null) {
        lastFocus.current = null;
      }
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, []);
  // After every render, and after the effects above and those of the rows, which know better where to go.
  useEffect(() => {
    const last = lastFocus.current;
    const current = document.activeElement;
    if (last === null || (current !== null && current !== document.body && !current.matches(":disabled"))) return;
    if (last.element.isConnected && !last.element.matches(":disabled")) return;
    const rows = document.querySelectorAll("[data-task-id]");
    const sameRow = last.row === -1 ? undefined : rows[Math.min(last.row, rows.length - 1)];
    const candidates = [
      // The control with the same role in the task that took the place of the one that left.
      Array.from(sameRow?.querySelectorAll<HTMLElement>(CONTROLS) ?? []).find(
        (control) => controlRole(control) === last.role,
      ),
      // Undo just used up: Redo is the only way back, and the reverse.
      last.element === undoRef.current ? redoRef.current : undefined,
      last.element === redoRef.current ? undoRef.current : undefined,
      query === "" ? undefined : searchRef.current,
      newTaskRef.current,
    ];
    candidates.find((candidate) => candidate != null && !candidate.matches(":disabled"))?.focus();
  });

  /** Dispatches an action and tells screen readers what it did. */
  const act = (action: HistoryAction) => {
    announce(describeChange(action, history, historyReducer(history, action)));
    dispatch(action);
  };
  // The keyboard listener below is installed once; it reaches the current "act" through this ref.
  const actRef = useRef(act);
  useEffect(() => {
    actRef.current = act;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (helpRef.current?.open === true) return;
      const shortcut = matchShortcut(event, isTextField(event.target));
      if (shortcut === undefined) return;
      event.preventDefault();
      if (shortcut === "newTask") newTaskRef.current?.focus();
      if (shortcut === "search") searchRef.current?.focus();
      if (shortcut === "undo") actRef.current({ type: "undone" });
      if (shortcut === "redo") actRef.current({ type: "redone" });
      if (shortcut === "help") helpRef.current?.showModal();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const visible = filterTasks(tasks, { status, query });
  const active = countActive(tasks);
  const today = toIsoDay(new Date());

  const { handleProps, rowState } = useReorder(visible, (id, visibleIndex) => {
    const toIndex = moveTargetIndex(tasks, visible, id, visibleIndex);
    if (toIndex !== undefined) act({ type: "moved", id, toIndex });
  });

  const deleteTask = (id: string) => {
    const index = visible.findIndex((task) => task.id === id);
    focusAfterDelete.current = (visible[index + 1] ?? visible[index - 1])?.id ?? "new";
    act({ type: "deleted", id });
  };

  const shown = (count: number) => `${String(count)} ${count === 1 ? "task" : "tasks"} shown.`;

  return (
    <main className="App">
      <header className="appHeader">
        <h1>
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--accent-fill)" />
            <path
              d="M9 16.5l4.5 4.5L23 11.5"
              fill="none"
              stroke="#fff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          To-do list
        </h1>
        <button
          type="button"
          className="secondary"
          onClick={() => helpRef.current?.showModal()}
        >
          Shortcuts <kbd>?</kbd>
        </button>
      </header>
      {store.readOnly && (
        <p className="notice" role="alert">
          The tasks saved in this browser could not be read or copied aside. They are left untouched: what you do
          now is not saved.
        </p>
      )}

      <QuickAdd
        today={today}
        inputRef={newTaskRef}
        onAdd={(entry) => {
          act({ type: "added", id: crypto.randomUUID(), ...entry });
        }}
      />

      <div className="toolbar">
        <div className="filters" role="group" aria-label="Show">
          {STATUS_FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              className="secondary"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value);
                announce(shown(filterTasks(tasks, { status: value, query }).length));
              }}
            >
              {value}
            </button>
          ))}
        </div>
        <label htmlFor="search" className="visuallyHidden">
          Search tasks
        </label>
        <input
          id="search"
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            announce(shown(filterTasks(tasks, { status, query: event.target.value }).length));
          }}
          placeholder="Search text or #tag"
          autoComplete="off"
        />
        <div className="historyButtons">
          <button
            type="button"
            className="secondary"
            ref={undoRef}
            disabled={history.past.length === 0}
            onClick={() => {
              act({ type: "undone" });
            }}
          >
            Undo
          </button>
          <button
            type="button"
            className="secondary"
            ref={redoRef}
            disabled={history.future.length === 0}
            onClick={() => {
              act({ type: "redone" });
            }}
          >
            Redo
          </button>
        </div>
      </div>

      <p className="counter">
        {active} {active === 1 ? "task" : "tasks"} left
        {tasks.length > 0 && ` · ${String(tasks.length)} in total`}
        {visible.length !== tasks.length && ` · ${String(visible.length)} shown`}
      </p>

      {tasks.length === 0 ? (
        <div className="empty">
          <p className="emptyTitle">Nothing to do yet.</p>
          <p>
            Type a task above and press <kbd>Enter</kbd>. Press <kbd>?</kbd> for the shortcuts.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p className="emptyTitle">No task matches the current filter.</p>
          <p>Change the search or show all tasks.</p>
        </div>
      ) : (
        <ul className="list" aria-label="Tasks">
          {visible.map((task, index) => (
            <TaskItem
              key={task.id}
              task={task}
              today={today}
              dispatch={act}
              onDelete={deleteTask}
              rowState={rowState(index)}
              handleProps={handleProps(task.id)}
            />
          ))}
        </ul>
      )}

      <footer className="appFooter">
        Your tasks stay in this browser and the app works offline.{" "}
        <a href="https://github.com/stephane-boulanger/todo-react-app">Source on GitHub</a>
      </footer>

      <p className="visuallyHidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement.text}
        {announcement.count % 2 === 1 ? "\u00a0" : ""}
      </p>

      <ShortcutsDialog dialogRef={helpRef} />
    </main>
  );
}

export default App;
