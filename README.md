# To-do list

A small to-do list built with React. I wrote the first version in November 2022 as a learning exercise
(two commits, Create React App) and picked it up again in December 2026 to finish it properly.
The 2022 commits are kept as they were; everything after them is the 2026 rework.

![The to-do list with two tasks](docs/screenshot.png)

## What it does today

- Add a task with the button or the Enter key. Empty input is ignored; the field is cleared after each task.
- Delete a task.
- Tasks stay after a reload: they are saved in the browser's `localStorage`. Nothing leaves your machine.
- A task is at most 200 characters (longer text is cut when the task is added), and long words wrap instead of
  stretching the page.

There is no server, no account and no API key.

## Run it

Requires Node.js `^20.19.0` or `>=22.12.0` (the range Vite 8 supports).

```bash
npm install
npm start        # development server, prints the local URL
npm run build    # production build in dist/
npm run preview  # serves the production build
```

## What changed from the 2022 version

| 2022 | Now |
| --- | --- |
| Create React App 5, no longer maintained | Vite 8 and React 19 |
| The build failed in CI because of an unused import | `npm run build` passes |
| The delete button received the click event instead of the task | Each task has an id and is deleted by it |
| List items had no `key` | Keyed by task id |
| Empty tasks were accepted, the field kept its text | Input is trimmed, empty input ignored, field cleared |
| Tasks were lost on reload | Saved in `localStorage` |
| Default Create React App README | This file |

## Known limits

- No automated tests yet. They come with the TypeScript rework, which is the next step.
- Tasks live in one browser profile; there is no sync between devices.
- If `localStorage` is unavailable or holds an unreadable value, the app starts with an empty list.

## Roadmap

TypeScript in strict mode with a tested reducer, more task features (complete, edit, reorder, due date),
keyboard shortcuts, offline support, end-to-end tests and an accessibility pass.
