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
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M5 3.5a1.25 1.25 0 1 1 0-.01zm6 0a1.25 1.25 0 1 1 0-.01zM5 8a1.25 1.25 0 1 1 0-.01zm6 0a1.25 1.25 0 1 1 0-.01zM5 12.5a1.25 1.25 0 1 1 0-.01zm6 0a1.25 1.25 0 1 1 0-.01z" />
          </svg>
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
      <div className="taskActions">
        {draft === null && (
          <button
            type="button"
            className="iconButton"
            ref={editButton}
            title="Edit"
            aria-label={`Edit task: ${task.text}`}
            onClick={() => {
              setDraft(task.text);
            }}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M11.5 1.8a1.6 1.6 0 0 1 2.3 0l.4.4a1.6 1.6 0 0 1 0 2.3l-8 8a1 1 0 0 1-.4.25l-3 .9a.5.5 0 0 1-.62-.62l.9-3a1 1 0 0 1 .25-.42zm1.6.7a.6.6 0 0 0-.9 0L11 3.7 12.3 5l1.2-1.2a.6.6 0 0 0 0-.9zM11.6 5.7 10.3 4.4 4 10.7l-.6 1.9 1.9-.6z" />
            </svg>
          </button>
        )}
        <button
          type="button"
          className="iconButton deleteButton"
          title="Delete"
          aria-label={`Delete task: ${task.text}`}
          onClick={() => {
            onDelete(task.id);
          }}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6.5 1.5a1 1 0 0 0-1 1V3H3a.5.5 0 0 0 0 1h.5l.6 8.6A1.5 1.5 0 0 0 5.6 14h4.8a1.5 1.5 0 0 0 1.5-1.4L12.5 4h.5a.5.5 0 0 0 0-1h-2.5v-.5a1 1 0 0 0-1-1zm3 1.5h-3v-.5h3zM4.5 4h7l-.6 8.5a.5.5 0 0 1-.5.5H5.6a.5.5 0 0 1-.5-.5zm2 2a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0v-4a.5.5 0 0 1 .5-.5zm3 0a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0v-4a.5.5 0 0 1 .5-.5z" />
          </svg>
        </button>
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
              {priority[0]?.toUpperCase()}
              {priority.slice(1)} priority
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
      </div>
    </li>
  );
}
