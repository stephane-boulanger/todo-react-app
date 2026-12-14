import { useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import type { TaskList } from "./tasks.ts";

interface Drag {
  readonly id: string;
  readonly from: number;
  readonly over: number;
}

/** Index of the row under a vertical position; the first or last row when outside the list. */
function rowIndexAt(list: HTMLElement, clientY: number): number {
  const rows = Array.from(list.querySelectorAll<HTMLElement>("[data-task-id]"));
  const index = rows.findIndex((row) => clientY < row.getBoundingClientRect().bottom);
  return index === -1 ? rows.length - 1 : index;
}

/**
 * Reordering of the visible rows from a handle: drag with a mouse, pen or
 * finger, or the up and down arrows. One drag is one move, so one undo step.
 */
export function useReorder(visible: TaskList, onMove: (id: string, visibleIndex: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);

  const handleProps = (id: string) => ({
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const from = visible.findIndex((task) => task.id === id);
      setDrag({ id, from, over: from });
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const list = event.currentTarget.closest("ul");
      if (drag === null || list === null) return;
      const over = rowIndexAt(list, event.clientY);
      if (over !== drag.over) setDrag({ ...drag, over });
    },
    onPointerUp() {
      if (drag !== null && drag.over !== drag.from) onMove(drag.id, drag.over);
      setDrag(null);
    },
    onPointerCancel() {
      setDrag(null);
    },
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
      if (step === 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      onMove(id, visible.findIndex((task) => task.id === id) + step);
    },
  });

  /** "dragging" for the moved row, "dropBefore" or "dropAfter" for the row it would land on. */
  const rowState = (index: number): string => {
    if (drag === null) return "";
    if (index === drag.from) return "dragging";
    if (index !== drag.over) return "";
    return drag.over < drag.from ? "dropBefore" : "dropAfter";
  };

  return { handleProps, rowState };
}
