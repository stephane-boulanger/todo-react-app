import { useEffect, useRef, useState } from "react";
import type { HTMLAttributes } from "react";
import { isOverdue } from "./filters.ts";
import type { HistoryAction } from "./history.ts";
import { MAX_TEXT_LENGTH, PRIORITIES, isPriority } from "./tasks.ts";
import type { Task } from "./tasks.ts";

interface TaskItemProps {
  readonly task: Task;
  readonly today: string;
  readonly dispatch: (action: HistoryAction) => void;
  readonly onDelete: (id: string) => void;
  /** Extra class for the row while a task is dragged. */
  readonly rowState: string;
  readonly handleProps: HTMLAttributes<HTMLButtonElement>;
}

export function TaskItem({
  task,
  today,
  dispatch,
  onDelete,
  rowState,
  handleProps,
}: TaskItemProps) {
  // null: not editing. Otherwise the text being typed.
  const [draft, setDraft] = useState<string | null>(null);
  const overdue = isOverdue(task, today);
  const editButton = useRef<HTMLButtonElement>(null);
  // Set when the edit ends from the keyboard: the focus then returns to the Edit button.
  const refocus = useRef(false);

  useEffect(() => {
    if (draft === null && refocus.current) {
      refocus.current = false;
      editButton.current?.focus();
    }
  }, [draft]);

  const save = () => {
    if (draft === null) return;
    dispatch({ type: "edited", id: task.id, text: draft });
    setDraft(null);
  };

  const className = ["task", task.done ? "done" : "", overdue ? "overdue" : "", rowState]
    .filter(Boolean)
    .join(" ");

  return (
    <li className={className} data-priority={task.priority} data-task-id={task.id}>
      <div className="taskMain">
        <button
          type="button"
          className="handle"
          aria-label={`Move task: ${task.text}`}
          aria-keyshortcuts="ArrowUp ArrowDown"
          title="Drag, or use the up and down arrows"
          {...handleProps}
        >
          ⋮⋮
        </button>
        <input
          type="checkbox"
          checked={task.done}
          aria-label={`Done: ${task.text}`}
          onChange={() => {
            dispatch({ type: "toggled", id: task.id });
          }}
        />
        {draft === null ? (
          <span
            className="taskText"
            onDoubleClick={() => {
              setDraft(task.text);
            }}
          >
            {task.text}
          </span>
        ) : (
          <input
            className="taskEdit"
            value={draft}
            maxLength={MAX_TEXT_LENGTH}
            aria-label={`Edit task: ${task.text}`}
            autoFocus
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "Escape") return;
              // Without this, the same key press would go on to the Edit button that gets the focus back.
              event.preventDefault();
              refocus.current = true;
              if (event.key === "Enter") save();
              else setDraft(null);
            }}
          />
        )}
      </div>
      <div className="taskMeta">
        {task.tags.map((tag) => (
          <span className="chip" key={tag}>
            #{tag}
          </span>
        ))}
        {overdue && <span className="overdueBadge">Overdue</span>}
        <select
          value={task.priority}
          aria-label={`Priority of: ${task.text}`}
          onChange={(event) => {
            const priority = event.target.value;
            if (isPriority(priority)) dispatch({ type: "prioritySet", id: task.id, priority });
          }}
        >
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority} priority
            </option>
          ))}
        </select>
        <input
          type="date"
          value={task.due ?? ""}
          aria-label={`Due date of: ${task.text}`}
          onChange={(event) => {
            dispatch({ type: "dueSet", id: task.id, due: event.target.value || null });
          }}
        />
        {draft === null && (
          <button
            type="button"
            className="secondary"
            ref={editButton}
            aria-label={`Edit task: ${task.text}`}
            onClick={() => {
              setDraft(task.text);
            }}
          >
            Edit
          </button>
        )}
        <button
          type="button"
          className="deleteButton"
          aria-label={`Delete task: ${task.text}`}
          onClick={() => {
            onDelete(task.id);
          }}
        >
          ×
        </button>
      </div>
    </li>
  );
}
