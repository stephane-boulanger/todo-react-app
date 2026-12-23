# To-do list

**Live demo: https://stephane-boulanger.github.io/todo-react-app/**

[![CI](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml/badge.svg)](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml)

**Type `Call the bank tomorrow !high #admin`. The task gets its date, its priority and its tag, with no AI and no server.**

A to-do list built with React and TypeScript. I started it in November 2022 as a learning exercise with Create React App, the
year I took the full-stack bootcamp of Le Reacteur, and have since rebuilt it in TypeScript. The original commits are still
in the history.

![The to-do list on a wide screen, light theme](docs/screenshots/after-1440.png)

## What it does today

- Add a task in one line: the example above becomes the task "Call the bank", due tomorrow, high priority, tagged
  `admin`. A preview under the field shows how the line is read before you add it.
  Empty input is ignored; the field is cleared after each task.
- Mark a task as done, edit its text in place (double-click or the Edit button; Enter saves, Escape cancels),
  or delete it.
- Give a task a priority (low, normal, high) and a due date. A task that is not done and whose date has passed
  is labelled "Overdue".
- Show all, active or completed tasks, and search by text or `#tag`. The search ignores case and accents and
  needs every word to match. A counter shows how many tasks are left.
- Reorder tasks by dragging the handle (mouse, pen or touch) or with the up and down arrows on the handle.
  It also works while a filter or a search hides some tasks.
- Keyboard shortcuts, listed in the app (button "Shortcuts" or the `?` key).
- Undo and redo any change to the list, up to 100 steps.
- Tasks stay after a reload: they are saved in the browser's `localStorage`. Nothing leaves your machine.
- Works offline after the first visit, and can be installed as an app (PWA) from the browser.
- A task is at most 200 characters, counted as you see them (an emoji or an accented letter is one). Longer
  text is cut, and long words wrap instead of stretching the page.

There is no server, no account and no API key.

## Quick entry

The line is read locally by a pure function, [`parseQuickEntry`](src/quickEntry.ts). No service is called.

| You type | Result |
| --- | --- |
| `!low`, `!normal`, `!high` anywhere | Priority; the last one wins |
| `#name` anywhere, the name starting with a letter | Tag, in lower case (`#42` stays text). A name has letters, digits, `-` and `_`, 30 characters at most; a task has 10 tags at most, a further one stays in the text |
| `today`, `tomorrow`, a weekday, or `2027-01-15` as the last word | Due date; a weekday is its next occurrence after today |
| `\tomorrow`, `\#admin`, `\!high` | Kept as text, without the backslash |

Some lines can be read two ways. The rules, each covered by a test case in
[`src/quickEntry.test.ts`](src/quickEntry.test.ts):

- A date word counts only as the last word: "Watch Tomorrow Never Dies" keeps its title.
- A date word alone is the task itself: "Tomorrow" has no due date.
- A word with punctuation or an impossible day is text: "tomorrow.", "2026-02-30".
- If only marks were typed ("!high #admin"), the whole line becomes the text, so nothing typed is lost.

Editing a task in place changes its text only; it is not read again as a quick entry.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `N` | Write a new task |
| `/` | Search |
| `Ctrl` or `⌘` + `Z` | Undo |
| `Ctrl` or `⌘` + `Shift` + `Z`, or `Ctrl` or `⌘` + `Y` | Redo |
| `?` | Show the list of shortcuts |
| `Enter` | In a text field: add the task or save the edit |
| `Esc` | While editing: cancel. In the list of shortcuts: close |
| `↑` `↓` on a task's move handle | Move the task up or down |

The first five do nothing while you type in a field, so the field's own undo keeps working.

## Design

One centred column, system fonts, one accent colour; red is kept for overdue tasks, high priority, delete and
the storage notice.
The dark theme follows the system setting (`prefers-color-scheme`); there is no switch in the app. Transitions
last 120 ms and are switched off when the system asks for reduced motion. On touch screens buttons and
fields are at least 44 px high; the checkbox stays 24 px. Under 480 px the Add button goes below the entry field. Colours, radius and speed are CSS custom properties in [`src/index.css`](src/index.css); there is no
CSS framework.

Before and after the redesign, same data, same browser:

| Width | Before | After |
| --- | --- | --- |
| 375 px | <img src="docs/screenshots/before-375.png" width="240" alt="Before, 375 px wide"> | <img src="docs/screenshots/after-375.png" width="240" alt="After, 375 px wide"> |
| 768 px | <img src="docs/screenshots/before-768.png" width="360" alt="Before, 768 px wide"> | <img src="docs/screenshots/after-768.png" width="360" alt="After, 768 px wide"> |
| 1440 px | <img src="docs/screenshots/before-1440.png" width="360" alt="Before, 1440 px wide"> | <img src="docs/screenshots/after-1440.png" width="360" alt="After, 1440 px wide"> |

| Dark theme, 1440 px | Dark theme, 375 px | Empty list, 375 px |
| --- | --- | --- |
| <img src="docs/screenshots/after-1440-dark.png" width="360" alt="Dark theme, 1440 px wide"> | <img src="docs/screenshots/after-375-dark.png" width="200" alt="Dark theme, 375 px wide"> | <img src="docs/screenshots/after-375-empty.png" width="200" alt="Empty list, 375 px wide"> |

End-to-end tests check the three widths for horizontal scroll (long text, edit field and dialog included), the
dark and light page colours, the focus ring, and that no transition or animation is left under reduced motion
([`e2e/design.spec.ts`](e2e/design.spec.ts)).

## Architecture and decisions

No server, no account, no API key, no state library. The only runtime dependencies are `react` and `react-dom`.

### Modules

| Module | Role | Reads the clock, storage or DOM? |
| --- | --- | --- |
| [`src/tasks.ts`](src/tasks.ts) | `Task` type, `tasksReducer`, validation of text, tags, priority and day | No |
| [`src/history.ts`](src/history.ts) | Undo and redo around the reducer | No |
| [`src/filters.ts`](src/filters.ts) | Status filter, search, counter, overdue rule, move target under a filter | No |
| [`src/quickEntry.ts`](src/quickEntry.ts) | Parser of the one-line entry | No |
| [`src/shortcuts.ts`](src/shortcuts.ts) | Key press to global shortcut, and the list shown in the app | No |
| [`src/announce.ts`](src/announce.ts) | Sentence announced to screen readers after an action | No |
| [`src/storage.ts`](src/storage.ts) | Stored format, `migrate`, `openTaskStore`, `browserStorage` | `openTaskStore` only uses the storage object it is given; `browserStorage` is the one function that reads the global `localStorage` |
| [`src/App.tsx`](src/App.tsx), [`TaskItem.tsx`](src/TaskItem.tsx), [`QuickAdd.tsx`](src/QuickAdd.tsx), [`ShortcutsDialog.tsx`](src/ShortcutsDialog.tsx), [`useReorder.ts`](src/useReorder.ts) | React components and the drag hook | Yes |
| [`src/sw.js`](src/sw.js), [`vite.config.ts`](vite.config.ts) | Service worker and the build step that completes it | Yes |

Every module of the first seven rows has its unit tests next to it (`src/*.test.ts`). The Vite plugin also reads
the built files from disk.

### State

- **One pure reducer.** Every change to the tasks goes through `tasksReducer`: `added`, `toggled`, `edited`,
  `prioritySet`, `dueSet`, `deleted`, `moved`. `App` holds it with `useReducer`, wrapped by `historyReducer`; undo and redo restore snapshots, including the
  initial list loaded from storage. The rest is interface state kept in
  `useState`: text being typed, filter, drag in progress, text of the live region. A single list on a single
  screen does not need a state library.
- **Nothing implicit goes in.** Ids are created by the component (`crypto.randomUUID()`) and passed in the
  action; "today" is passed to the parser and to the overdue rule. The same input always gives the same
  output, so tests need no mock of the clock or of randomness.
- **No change, same array.** An action that changes nothing returns the array it received. `historyReducer`
  relies on it to add no undo step, and React to skip the save.
- **Undo keeps whole lists**, not inverse actions: `past`, `present`, `future`, capped at 100 steps. Lists
  share the task objects that did not change. It cannot drift from the reducer; the price is memory, bounded
  by the cap. The history is not stored, so it is empty after a reload.
- **A drag is one `moved` action**, so one undo step. When a filter hides tasks, `moveTargetIndex` turns a
  position in the visible list into a position in the full list.

### Stored data

`localStorage` holds `{ "version": 3, "tasks": [...] }` under the key `todo-react-app:tasks`. Version 1 was a
bare array of `{ id, text, done? }`; version 2 added priority and due date; version 3 adds tags.

- **One tolerant reader instead of a chain of migrations.** Each version only added fields, so `migrate`
  reads the three shapes with the same code: a missing or invalid field gets its default, an unreadable item
  is dropped, the others are kept in order.
- **An unknown value is not overwritten by the app's own list.** A value `migrate` does not recognise, for example one written by a
  newer version, is copied to `todo-react-app:tasks:unreadable` before the app starts from an empty list. If
  that copy fails because the storage is full, or if reading itself fails, `openTaskStore` becomes read-only:
  the app shows a notice, works in memory for the session and leaves the stored value as it was. Only one copy
  is kept: a second unknown value replaces the first.
- **The 200-character limit lives in the logic**, in `normalizeText`, applied by the reducer and by `migrate`.
  It counts graphemes with `Intl.Segmenter`, so an emoji or an accented letter is never cut in two. The fields
  carry no `maxLength`: that attribute counts UTF-16 units, so it can split a multi-code-point emoji and disagree with
  the limit the logic applies.

### Interface

- **Quick entry is a hand-written parser**, not a date library: four kinds of token and a short list of date
  words. The rules were chosen so that an ambiguous line keeps its words as text rather than guessing.
- **Reordering uses Pointer Events** rather than HTML drag and drop or a library: one code path for mouse, pen
  and touch, and the arrow keys on the same handle ([`useReorder.ts`](src/useReorder.ts)).
- **The service worker is written by hand** and completed at build time, rather than generated by a PWA
  plugin: the need is only to store the built files and serve them. On a first visit it takes control of the open page at
  once. An update waits (no `skipWaiting`) until every tab running the previous version is closed, so two
  versions of the app never mix; the cost is that an update does not show while a tab stays open.
- **Plain CSS with custom properties**, system fonts, no CSS framework and no font download.

### Tooling

- TypeScript in strict mode with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; ESLint with the
  type-aware `strictTypeChecked` rules and the React hooks rules.
- TypeScript is pinned to 6.0 because `typescript-eslint` 8 does not accept TypeScript 7 yet.
- The two commits of 2022 are still at the root of the history. Every change since then went through a pull request
  merged with a merge commit, and CI has run on each one since the second.

## Accessibility

- Everything can be done with the keyboard: adding, completing, editing, priority, due date, reordering
  (arrows on the move handle), deleting, filters, search, undo and redo.
- The focus stays on a control after each action. After a delete it moves to the next task (or the previous
  one, or the entry field); after an edit ended with Enter or Escape it returns to the Edit button. When the
  focused control leaves the page or is disabled (a task hidden by the filter, Undo with nothing left to undo),
  it moves to the control with the same role in the next task, to Redo or Undo, to the search field or to the
  entry field. A click outside any control is left alone.
- Each change is announced to screen readers through a live region, for example "Added: Call the bank.",
  "Charlie: position 1 of 3.", "2 tasks shown.". A position is the one in the whole list, also while a filter
  hides tasks. The sentences come from a pure function,
  [`describeChange`](src/announce.ts).
- Checked automatically with axe (WCAG 2.0, 2.1 and 2.2 A and AA rules, plus best practices): no violation on
  the empty list, a filled list, a task being edited, an empty search result, the shortcuts dialog and the
  read-only storage notice, at 375 and 1280 px, in the light and in the dark theme.
- Lighthouse: 100 in accessibility and 100 in best practices, on the mobile and the desktop profile.
  Reports and commands are in [`docs/lighthouse`](docs/lighthouse).

Not tested with a real screen reader: the announcements are checked through the DOM only.

## Offline

The build writes a service worker, `dist/sw.js`: the list of built files and a hash of their content
(a small Vite plugin in [`vite.config.ts`](vite.config.ts)), followed by [`src/sw.js`](src/sw.js). No library.

- On the first visit the worker stores every built file. From then on the app starts from that copy, with or
  without network. Tasks were already local, so everything works offline.
- A deployment that changes a built file changes the hash. The browser then installs the new worker in the
  background, which fetches every file again from the server, and switches to it once every tab of the app is
  closed: an update appears on the first visit after that.
- The worker is registered by the production build only, not by `npm start`.
- The build uses relative URLs, so the same `dist/` works at a domain root and under `/todo-react-app/`.

The demo is deployed to GitHub Pages by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) on each
push to `main`, after lint, types and tests.

## Tests

| Kind | Where | What |
| --- | --- | --- |
| Unit (Vitest) | `src/*.test.ts` | The pure modules: reducer, history, filters, storage format, quick entry, shortcuts, announcements |
| End to end (Playwright, Chromium) | `e2e/*.spec.ts` | The production build in a real browser: main flows, keyboard-only flow, stored formats, offline start, axe, layout and themes |

Both run in CI on every pull request, with lint, type check and build.

## Run it

Requires Node.js `^22.13.0`, `^24.0.0` or `>=26.0.0`: the versions accepted by Vite 8, Vitest 5 and ESLint 10
together. CI runs on Node 22 and 24.

```bash
npm install
npm start          # development server, prints the local URL
npm run build      # production build in dist/
npm run preview    # serves the production build
npm test           # unit tests (Vitest)
npm run lint       # ESLint, type-aware rules
npm run typecheck  # tsc --noEmit, strict mode
npm run check      # lint, types, tests and build, as in CI
npm run e2e        # end-to-end tests (Playwright); first run: npx playwright install chromium
```

## What changed from the 2022 version

| 2022 | Now |
| --- | --- |
| Create React App 5, no longer maintained | Vite 8 and React 19 |
| The build failed in CI because of an unused import | `npm run build` passes |
| The delete button received the click event instead of the task | Each task has an id and is deleted by it |
| List items had no `key` | Keyed by task id |
| Empty tasks were accepted, the field kept its text | Input is trimmed, empty input ignored, field cleared |
| Tasks were lost on reload | Saved in `localStorage`, with a versioned format |
| Add and delete only | Complete, edit, priority, due date, tags, filters, search, reorder, undo and redo |
| No keyboard shortcuts | One-line quick entry and keyboard shortcuts |
| Run locally only | Installable, works offline, deployed to GitHub Pages |
| JavaScript, no tests, no CI | TypeScript in strict mode, unit and end-to-end tests, lint and CI on every pull request |
| Basic styling, one fixed layout | Responsive layout, dark theme, visible focus, reduced motion respected |
| Default Create React App README | This file |

## Known limits

- End-to-end tests run in Chromium only. Dragging by touch is tested with emulated touch events, not on a real device.
- No test with a real screen reader.
- Quick entry reads English words only, and dates only as `YYYY-MM-DD`.
- The undo history is kept in memory: it is empty after a reload.
- Two tabs open on the app do not sync; the last one to save wins.
- TypeScript is pinned to 6.0: `typescript-eslint` 8 does not accept TypeScript 7 yet.
- Tasks live in one browser profile; there is no sync between devices.
- After a deployment, an open tab keeps the previous version until every tab of the app is closed.
- If `localStorage` is unavailable, the app works for the session and nothing is saved.
- If a save fails later, for example because the storage became full, the change stays in memory and no notice
  is shown.
- The "Overdue" label is computed when the list is drawn: a tab left open past midnight updates on the next
  change.
