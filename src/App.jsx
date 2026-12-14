import "./App.css";
import { useEffect, useState } from "react";
import { loadTasks, saveTasks } from "./storage.js";

const MAX_LENGTH = 200;

function App() {
  const [todoList, setTodoList] = useState(loadTasks);
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    saveTasks(todoList);
  }, [todoList]);

  const handleChange = (e) => {
    setNewTask(e.target.value);
  };

  const addTask = (e) => {
    e.preventDefault();
    // maxLength on the input does not stop a programmatic or pasted value, so cut here too.
    const text = newTask.trim().slice(0, MAX_LENGTH).trimEnd();
    if (text === "") return;
    setTodoList([...todoList, { id: crypto.randomUUID(), text }]);
    setNewTask("");
  };

  const deleteTask = (id) => {
    setTodoList(todoList.filter((task) => task.id !== id));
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
          onChange={handleChange}
          maxLength={MAX_LENGTH}
          placeholder="What needs to be done?"
          autoComplete="off"
        />
        <button type="submit">Add Task</button>
      </form>
      {todoList.length === 0 ? (
        <p className="empty">Nothing to do yet. Add your first task above.</p>
      ) : (
        <ul className="list">
          {todoList.map((task) => (
            <li className="task" key={task.id}>
              <span className="taskText">{task.text}</span>
              <button
                type="button"
                className="deleteButton"
                aria-label={`Delete task: ${task.text}`}
                onClick={() => deleteTask(task.id)}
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
