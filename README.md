# To-do list

[![CI](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml/badge.svg)](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml)

A small to-do list built with React. I wrote the first version in November 2022 as a learning exercise
(two commits, Create React App) and picked it up again in December 2026 to finish it properly.
The 2022 commits are kept as they were; everything after them is the 2026 rework.

![Screenshot of the to-do list](docs/screenshot.png)

## What it does today

- Add a task with the button or the Enter key. Empty input is ignored; the field is cleared after each task.
- Mark a task as done, edit its text in place (double-click or the Edit button; Enter saves, Escape cancels),
  or delete it.
- Give a task a priority (low, normal, high) and a due date. A task that is not done and whose date has passed
  is labelled "Overdue".
- Show all, active or completed tasks, and search by text. The search ignores case and accents and needs every
  word to match. A counter shows how many tasks are left.
- Undo and redo any change to the list, up to 100 steps.
- Tasks stay after a reload: they are saved in the browser's `localStorage`. Nothing leaves your machine.
- A task is at most 200 characters, counted as you see them (an emoji or an accented letter is one). Longer
  text is cut, and long words wrap instead of stretching the page.

There is no server, no account and no API key.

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
```

## How the state works

All task state goes through one pure reducer, [`src/tasks.ts`](src/tasks.ts): `added`, `toggled`, `edited`,
`prioritySet`, `dueSet`, `deleted` and `moved`. Ids are created by the caller and passed in the action, so the
reducer has no side effect and the same `(state, action)` always gives the same result. An action that changes
nothing returns the same array.

[`src/history.ts`](src/history.ts) wraps that reducer with undo and redo: it keeps the previous lists, adds no
step when nothing changed, and clears the redo stack after a new change. Filtering, search and the overdue rule
are pure functions in [`src/filters.ts`](src/filters.ts); "today" is passed in as an argument.

The reducer already handles `moved`; the interface for reordering is not built yet (see the roadmap).

### Stored data

`localStorage` holds `{ "version": 2, "tasks": [...] }` under the key `todo-react-app:tasks`. Version 1, written
by the first 2026 releases, was a bare array of `{ id, text, done? }`. [`migrate`](src/storage.ts) reads both,
repairs invalid fields, drops unreadable items, and is tested on each shape. A value it does not recognise,
for example one written by a newer version, is copied to `todo-react-app:tasks:unreadable` before the app
starts from an empty list. If that copy fails because the storage is full, the app does not write at all: it
shows a notice, works in memory for the session and leaves the stored value as it was.

Every pure module has unit tests next to it (`src/*.test.ts`).

## What changed from the 2022 version

| 2022 | Now |
| --- | --- |
| Create React App 5, no longer maintained | Vite 8 and React 19 |
| The build failed in CI because of an unused import | `npm run build` passes |
| The delete button received the click event instead of the task | Each task has an id and is deleted by it |
| List items had no `key` | Keyed by task id |
| Empty tasks were accepted, the field kept its text | Input is trimmed, empty input ignored, field cleared |
| Tasks were lost on reload | Saved in `localStorage`, with a versioned format |
| Add and delete only | Complete, edit, priority, due date, filters, search, undo and redo |
| JavaScript, no tests, no CI | TypeScript in strict mode, unit tests, lint and CI on every pull request |
| Default Create React App README | This file |

## Known limits

- The tests cover the pure modules (reducer, history, filters, storage format), not the React components or
  the browser.
- The undo history is kept in memory: it is empty after a reload.
- Two tabs open on the app do not sync; the last one to save wins.
- TypeScript is pinned to 6.0: `typescript-eslint` 8 does not accept TypeScript 7 yet.
- Tasks live in one browser profile; there is no sync between devices.
- If `localStorage` is unavailable, the app works for the session and nothing is saved.
- The "Overdue" label is computed when the list is drawn: a tab left open past midnight updates on the next
  change.

## Roadmap

One-line quick entry, keyboard shortcuts, reordering, offline support, end-to-end tests and an accessibility pass.
