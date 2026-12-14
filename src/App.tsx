import "./App.css";
import { useEffect, useReducer, useRef, useState } from "react";
import {
  STATUS_FILTERS,
  countActive,
  filterTasks,
  moveTargetIndex,
  toIsoDay,
} from "./filters.ts";
import type { StatusFilter } from "./filters.ts";
import { createHistory, historyReducer } from "./history.ts";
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

function App() {
  const [store] = useState(() => openTaskStore(browserStorage()));
  const [history, dispatch] = useReducer(historyReducer, store.initial, createHistory);
  const tasks = history.present;
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const newTaskRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    store.save(tasks);
  }, [store, tasks]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (helpRef.current?.open === true) return;
      const shortcut = matchShortcut(event, isTextField(event.target));
      if (shortcut === undefined) return;
      event.preventDefault();
      if (shortcut === "newTask") newTaskRef.current?.focus();
      if (shortcut === "search") searchRef.current?.focus();
      if (shortcut === "undo") dispatch({ type: "undone" });
      if (shortcut === "redo") dispatch({ type: "redone" });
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
    if (toIndex !== undefined) dispatch({ type: "moved", id, toIndex });
  });

  return (
    <main className="App">
      <header className="appHeader">
        <h1>To-do list</h1>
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
          The tasks saved in this browser could not be read, and there is no room to keep a copy of them. They are
          left untouched: what you do now is not saved.
        </p>
      )}

      <QuickAdd
        today={today}
        inputRef={newTaskRef}
        onAdd={(entry) => {
          dispatch({ type: "added", id: crypto.randomUUID(), ...entry });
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
          }}
          placeholder="Search text or #tag"
          autoComplete="off"
        />
        <div className="historyButtons">
          <button
            type="button"
            className="secondary"
            disabled={history.past.length === 0}
            onClick={() => {
              dispatch({ type: "undone" });
            }}
          >
            Undo
          </button>
          <button
            type="button"
            className="secondary"
            disabled={history.future.length === 0}
            onClick={() => {
              dispatch({ type: "redone" });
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
        <p className="empty">Nothing to do yet. Add your first task above.</p>
      ) : visible.length === 0 ? (
        <p className="empty">No task matches the current filter.</p>
      ) : (
        <ul className="list">
          {visible.map((task, index) => (
            <TaskItem
              key={task.id}
              task={task}
              today={today}
              dispatch={dispatch}
              rowState={rowState(index)}
              handleProps={handleProps(task.id)}
            />
          ))}
        </ul>
      )}

      <ShortcutsDialog dialogRef={helpRef} />
    </main>
  );
}

export default App;
