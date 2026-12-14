import type { Ref } from "react";
import { SHORTCUT_HELP } from "./shortcuts.ts";

export function ShortcutsDialog({ dialogRef }: { readonly dialogRef: Ref<HTMLDialogElement> }) {
  return (
    <dialog ref={dialogRef} className="shortcuts" aria-labelledby="shortcuts-title">
      <h2 id="shortcuts-title">Keyboard shortcuts</h2>
      <dl>
        {SHORTCUT_HELP.map((shortcut) => (
          <div key={shortcut.description}>
            <dt>
              {shortcut.keys.map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </dt>
            <dd>{shortcut.description}</dd>
          </div>
        ))}
      </dl>
      <form method="dialog">
        <button type="submit">Close</button>
      </form>
    </dialog>
  );
}
