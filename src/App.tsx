import "./App.css";
import { useEffect, useReducer, useState } from "react";
import type { SyntheticEvent } from "react";
import { STATUS_FILTERS, countActive, filterTasks, toIsoDay } from "./filters.ts";
import type { StatusFilter } from "./filters.ts";
import { createHistory, historyReducer } from "./history.ts";
import { loadTasks, saveTasks } from "./storage.ts";
import { MAX_TEXT_LENGTH } from "./tasks.ts";
import { TaskItem } from "./TaskItem.tsx";

function App() {
  const [history, dispatch] = useReducer(historyReducer, undefined, () =>
    createHistory(loadTasks()),
  );
  const tasks = history.present;
  const [newTask, setNewTask] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  const addTask = (event: SyntheticEvent) => {
    event.preventDefault();
    dispatch({ type: "added", id: crypto.randomUUID(), text: newTask });
    if (newTask.trim() !== "") setNewTask("");
  };

  const visible = filterTasks(tasks, { status, query });
  const active = countActive(tasks);
  const today = toIsoDay(new Date());

  return (
    <main className="App">
      <h1>To-do list</h1>
      <form className="addTask" onSubmit={addTask}>
        <label htmlFor="new-task" className="visuallyHidden">
          New task
        </label>
        <input
          id="new-task"
          value={newTask}
          onChange={(event) => {
            setNewTask(event.target.value);
          }}
          maxLength={MAX_TEXT_LENGTH}
          placeholder="What needs to be done?"
          autoComplete="off"
        />
        <button type="submit">Add Task</button>
      </form>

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
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          placeholder="Search"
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
          {visible.map((task) => (
            <TaskItem key={task.id} task={task} today={today} dispatch={dispatch} />
          ))}
        </ul>
      )}
    </main>
  );
}

export default App;
