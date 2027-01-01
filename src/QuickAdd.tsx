import { useState } from "react";
import type { Ref, SyntheticEvent } from "react";
import { parseQuickEntry } from "./quickEntry.ts";
import type { QuickEntry } from "./quickEntry.ts";

interface QuickAddProps {
  readonly today: string;
  readonly inputRef: Ref<HTMLInputElement>;
  readonly onAdd: (entry: QuickEntry) => void;
}

const dayFormat = new Intl.DateTimeFormat("en", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDay(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}

export function QuickAdd({ today, inputRef, onAdd }: QuickAddProps) {
  const [value, setValue] = useState("");
  const [missing, setMissing] = useState(false);
  const entry = parseQuickEntry(value, today);

  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (entry.text === "") {
      setMissing(true);
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    onAdd(entry);
    setValue("");
  };

  return (
    <form className="addTask" onSubmit={submit}>
      <label htmlFor="new-task" className="visuallyHidden">
        New task
      </label>
      <input
        id="new-task"
        ref={inputRef}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setMissing(false);
        }}
        placeholder="Pay rent friday !high #home"
        autoComplete="off"
        aria-describedby="new-task-preview"
      />
      <button type="submit">Add Task</button>
      <p id="new-task-preview" className="preview">
        {entry.text === "" ? (
          <span>
            {missing && <strong role="alert">Type a task first. </strong>}
            End with <kbd>today</kbd>, <kbd>tomorrow</kbd>, a weekday or a date like{" "}
            <kbd>2027-01-15</kbd>; add <kbd>!high</kbd> or <kbd>!low</kbd> and <kbd>#tags</kbd>.
          </span>
        ) : (
          <>
            <span className="previewText">{entry.text}</span>
            {entry.due !== null && <span className="chip">Due {formatDay(entry.due)}</span>}
            {entry.priority !== "normal" && <span className="chip">{entry.priority} priority</span>}
            {entry.tags.map((tag) => (
              <span className="chip" key={tag}>
                #{tag}
              </span>
            ))}
          </>
        )}
      </p>
    </form>
  );
}
