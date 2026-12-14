# Typeflow — Typing Speed Studio

A responsive, client-only typing speed test built with React, JavaScript, Vite, and Tailwind CSS.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build:

```bash
npm run build
npm run preview
```

## Features

- Default pangram: “The quick brown fox jumps over the lazy dog.”
- Live correct/incorrect/current-character highlighting and progress.
- 15s, 30s, 60s, 2m, and unlimited sessions; timer starts on first keystroke.
- Live WPM, CPM, accuracy, errors, correct characters, elapsed time.
- Beginner, Intermediate, and Advanced sentence sets.
- Session recap, personal best, and recent records saved in localStorage.
- Dark/light theme, optional typing tones, responsive layout.
- Restart shortcut (`Ctrl/Cmd + R`), paste/copy/cut/context-menu prevention.

WPM uses `(correct characters / 5) / elapsed minutes`. Unlimited mode counts upward. Typing is capped at the displayed sentence length; backspace is allowed.
