# To-do list

[![CI](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml/badge.svg)](https://github.com/stephane-boulanger/todo-react-app/actions/workflows/ci.yml)

**Type `Call the bank tomorrow !high #admin`. The task gets its date, its priority and its tag, with no AI and no server.**

[**Try it**](https://stephane-boulanger.github.io/todo-react-app/): your tasks stay in your browser.

![One line is typed, "Call the bank tomorrow !high #admin". A preview shows the date, the priority and the tag, then the task joins the list](docs/demo.gif)

## Why I built it

I started it in November 2022, the year I took the full-stack bootcamp of Le Reacteur. It was a learning exercise: add a task,
delete a task. I have since rebuilt it in TypeScript, with tests. The first commits are still in the history.

## What you can do

- **Add a task in one line.** A preview shows how the line is read before you press Enter.
- **Work from the keyboard.** `N` starts a new task, `/` searches, `?` shows every shortcut. To move a task, focus its handle and use the
  arrow keys.
- **Undo and redo,** up to 100 steps.
- **Use it offline.** After the first visit it needs no network, and it installs like an app.

## How it works

- **One pure function** receives every change to the list. That makes undo simple, and the logic easy to test.
- **The one-line entry is a small hand-written parser.** When a line can be read two ways, it keeps your words: "Watch Tomorrow
  Never Dies" stays a title.
- **Old saved lists still open.** The format has changed twice, and the app reads all three versions.
- **Accessible:** no violation found by axe in light and dark themes, and 100 for accessibility in Lighthouse.

React and TypeScript. The app needs nothing else at runtime. Unit tests and browser tests run on every pull request.

[All the features, the decisions and the limits](docs/details.md)

## Run it

Needs Node.js 22.13+, 24 or 26+.

```sh
npm install
npm start        # development server
npm run check    # lint, types, unit tests and build
npm run preview  # serves the production build
npm run e2e      # browser tests; first run: npx playwright install chromium
```

Code: [MIT license](LICENSE).
