# To-do list

[![CI](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml/badge.svg)](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml)

A small to-do list built with React. I wrote the first version in November 2022 as a learning exercise
(two commits, Create React App) and picked it up again in December 2026 to finish it properly.
The 2022 commits are kept as they were; everything after them is the 2026 rework.

![The to-do list with two tasks](docs/screenshot.png)

## What it does today

- Add a task with the button or the Enter key. Empty input is ignored; the field is cleared after each task.
- Mark a task as done, or delete it.
- Tasks stay after a reload: they are saved in the browser's `localStorage`. Nothing leaves your machine.
- A task is at most 200 characters (longer text is cut when the task is added), and long words wrap instead of
  stretching the page.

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
`deleted` and `moved`. Ids are created by the caller and passed in the action, so the reducer has no side effect
and the same `(state, action)` always gives the same result. An action that changes nothing returns the same array.

The reducer already handles `edited` and `moved`; the interface for editing and reordering is not built yet
(see the roadmap), so today the screen only dispatches `added`, `toggled` and `deleted`.

Reading from `localStorage` goes through [`parseTasks`](src/storage.ts), which keeps the readable tasks and drops
the rest. Both modules are covered by unit tests (`src/*.test.ts`).

## What changed from the 2022 version

| 2022 | Now |
| --- | --- |
| Create React App 5, no longer maintained | Vite 8 and React 19 |
| The build failed in CI because of an unused import | `npm run build` passes |
| The delete button received the click event instead of the task | Each task has an id and is deleted by it |
| List items had no `key` | Keyed by task id |
| Empty tasks were accepted, the field kept its text | Input is trimmed, empty input ignored, field cleared |
| Tasks were lost on reload | Saved in `localStorage` |
| JavaScript, no tests, no CI | TypeScript in strict mode, unit tests, lint and CI on every pull request |
| Default Create React App README | This file |

## Known limits

- The tests cover the reducer and the storage parser, not the React components or the browser.
- TypeScript is pinned to 6.0: `typescript-eslint` 8 does not accept TypeScript 7 yet.
- Tasks live in one browser profile; there is no sync between devices.
- If `localStorage` is unavailable or holds an unreadable value, the app starts with an empty list.

## Roadmap

Edit in place, reorder, due date and priority, filters, undo and redo, keyboard shortcuts, offline support,
end-to-end tests and an accessibility pass.
