import "./App.css";
import { useEffect, useReducer, useState } from "react";
import type { SyntheticEvent } from "react";
import { loadTasks, saveTasks } from "./storage.ts";
import { MAX_TEXT_LENGTH, tasksReducer } from "./tasks.ts";

function App() {
  const [tasks, dispatch] = useReducer(tasksReducer, undefined, loadTasks);
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  const addTask = (event: SyntheticEvent) => {
    event.preventDefault();
    dispatch({ type: "added", id: crypto.randomUUID(), text: newTask });
    if (newTask.trim() !== "") setNewTask("");
  };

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
      {tasks.length === 0 ? (
        <p className="empty">Nothing to do yet. Add your first task above.</p>
      ) : (
        <ul className="list">
          {tasks.map((task) => (
            <li className={task.done ? "task done" : "task"} key={task.id}>
              <label className="taskLabel">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => {
                    dispatch({ type: "toggled", id: task.id });
                  }}
                />
                <span className="taskText">{task.text}</span>
              </label>
              <button
                type="button"
                className="deleteButton"
                aria-label={`Delete task: ${task.text}`}
                onClick={() => {
                  dispatch({ type: "deleted", id: task.id });
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default App;
