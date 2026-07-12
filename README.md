# 🧩 Sudoku App

A full-stack Sudoku game with a React frontend and an Express/Node.js backend. The backend generates puzzles and holds the authoritative solution for each game session; the frontend renders an interactive board, validates moves instantly against the solution, and supports notes, keyboard controls, and multiple difficulty levels.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Running Locally](#running-locally)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [How It Works](#how-it-works)

## Features

- **Puzzle generation** — the backend generates a fully solved 9×9 board via randomized backtracking, then removes cells according to difficulty to produce the playable puzzle.
- **Four difficulty levels** — Easy, Medium, Hard, Expert (each removes a different number of cells: 30 / 40 / 50 / 56).
- **Instant client-side validation** — after a new game loads, the frontend caches the solution and validates every move locally (no network round-trip per move), keeping the game responsive.
- **Mistake tracking** — up to 3 mistakes allowed before game over; incorrect entries are highlighted and blink.
- **Notes / candidate mode** — toggle pencil-mark notes on any empty cell (1–9 candidates per cell).
- **Cell highlighting** — selecting a cell highlights its row, column, and 3×3 box, plus all cells sharing the same value.
- **Keyboard controls** — full keyboard play support (see [shortcuts](#how-it-works)).
- **Timer** — tracks elapsed time per game.
- **Reset & new game** — reset restores the original puzzle clues; new game fetches a freshly generated puzzle.
- **Reveal solution** — "Solve" button fills in the full solution for the current puzzle.
- **Responsive UI** — built with Create React App, styled via `App.css`.

## Tech Stack

### Frontend (`frontend/`)
- [React 19](https://react.dev/) (function components + hooks)
- [Create React App](https://create-react-app.dev/) (`react-scripts`) for build tooling/dev server
- [Testing Library](https://testing-library.com/) (`@testing-library/react`, `jest-dom`, `user-event`) for component tests
- [web-vitals](https://www.npmjs.com/package/web-vitals) for performance metrics
- Plain CSS (no CSS framework)

### Backend (`backend/`)
- [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/) — REST API server
- [cors](https://www.npmjs.com/package/cors) — cross-origin requests from the React dev server
- [helmet](https://helmetjs.github.io/) — HTTP security headers
- [morgan](https://www.npmjs.com/package/morgan) — HTTP request logging
- [nodemon](https://nodemon.io/) (dev dependency) — auto-restart during development
- In-memory game store (a `Map` keyed by generated game IDs) — no database; game state is lost on server restart

## Project Structure

```
sudoku-app/
├── backend/
│   ├── server.js          # Express app, SudokuSession class, all API routes
│   └── package.json
└── frontend/
    ├── public/             # static HTML shell, icons, manifest
    ├── src/
    │   ├── App.js          # all game UI + client-side logic
    │   ├── App.css         # styling
    │   └── index.js        # React entry point
    └── package.json
```

## API Reference

Base URL defaults to `http://localhost:5000` (overridable via `REACT_APP_API_URL` on the frontend). All game endpoints operate on an in-memory session identified by `gameId`.

| Method | Endpoint | Body / Params | Description |
|---|---|---|---|
| `POST` | `/api/game/new` | `{ difficulty }` (`easy`\|`medium`\|`hard`\|`expert`, defaults to `medium`) | Generates a new puzzle and session, returns the game state including `gameId` |
| `GET` | `/api/game/:gameId` | — | Returns the current state of a game session |
| `GET` | `/api/game/:gameId/solution` | — | Returns the full solved board for that game |
| `POST` | `/api/game/move` | `{ gameId, row, col, value }` | Attempts to place `value` at `(row, col)`; tracks mistakes and win/game-over state |
| `POST` | `/api/game/note` | `{ gameId, row, col, value }` | Toggles a pencil-mark candidate note on a cell |
| `POST` | `/api/game/clear` | `{ gameId, row, col }` | Clears a cell's value and notes |
| `POST` | `/api/game/reset` | `{ gameId }` | Resets the board back to its original clues, clears mistakes/notes |
| `GET` | `/api/game/:gameId/highlights` | `{ gameId, value }` (body) | Returns all cells currently containing `value` |
| `GET` | `/api/health` | — | Health check; returns `{ status: 'OK', games: <activeGameCount> }` |

Game state returned by most endpoints:

```json
{
  "board": [[...9x9...]],
  "originalBoard": [[...9x9...]],
  "difficulty": "medium",
  "mistakes": 0,
  "maxMistakes": 3,
  "elapsedTime": 0,
  "formattedTime": "00:00",
  "gameOver": false,
  "won": false,
  "notes": [[...9x9 arrays of candidate numbers...]],
  "gameId": "game_1_1700000000000"
}
```

> Note: the frontend fetches the solution once at game start (`GET /api/game/:gameId/solution`) and validates subsequent moves client-side for a snappy UI, rather than calling `POST /api/game/move` on every keystroke.

## Running Locally

### Prerequisites
- [Node.js](https://nodejs.org/) 18+ and npm (backend uses standard CommonJS; frontend requires a version compatible with React 19 / react-scripts 5)
- Two terminal windows/tabs (one for backend, one for frontend)

### 1. Clone the repository

```bash
git clone https://github.com/anand58/sudoku-app.git
cd sudoku-app
```

### 2. Start the backend

```bash
cd backend
npm install
npm run dev      # starts with nodemon (auto-restart on change)
# or: npm start  # plain node
```

The API server starts on **http://localhost:5000** by default (configurable via `PORT`).

### 3. Start the frontend

In a separate terminal:

```bash
cd frontend
npm install
npm start
```

The React dev server starts on **http://localhost:3000** and opens automatically in your browser. It proxies API calls to the backend URL configured via `REACT_APP_API_URL` (defaults to `http://localhost:5000` if unset).

### 4. Play

Open [http://localhost:3000](http://localhost:3000), pick a difficulty, and start solving.

## Environment Variables

### `backend/`
| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Port the Express server listens on |

### `frontend/`
Create a `frontend/.env` file if you need to point at a non-default backend:

| Variable | Default | Description |
|---|---|---|
| `REACT_APP_API_URL` | `http://localhost:5000` | Base URL the frontend uses for all API requests |

## Available Scripts

### Backend (`backend/package.json`)
- `npm start` — run the server with plain `node`
- `npm run dev` — run the server with `nodemon` for auto-reload during development

### Frontend (`frontend/package.json`)
- `npm start` — run the CRA dev server
- `npm run build` — produce an optimized production build in `frontend/build/`
- `npm test` — run the Jest/Testing Library test suite in watch mode
- `npm run eject` — eject from Create React App's managed configuration (irreversible)

## How It Works

**Puzzle generation:** the backend fills a 9×9 grid using randomized backtracking (`fillBoard`), producing a valid, fully solved Sudoku board. It then randomly zeroes out a number of cells based on difficulty (`removeNumbers`) to create the puzzle, and snapshots that state as `originalBoard` (the fixed clues that can't be edited).

**Session model:** each `POST /api/game/new` call creates a `SudokuSession` instance held in an in-memory `Map` on the server, keyed by a generated `gameId`. There is no persistence layer — restarting the backend clears all active games.

**Client-side validation:** once a game loads, the frontend fetches both the playable board and the full solution, then validates every subsequent move locally by comparing against the cached solution — avoiding a network round-trip per keystroke. The backend's own `/api/game/move` endpoint independently re-validates moves and tracks authoritative mistake/win state for callers that use it directly.

**Keyboard shortcuts:**
| Key(s) | Action |
|---|---|
| `1`–`9` | Fill the selected cell |
| `↑ ↓ ← →` / `W A S D` | Move the selected cell |
| `Delete` / `Backspace` | Clear the selected cell |
| `N` | Toggle notes mode |
| `Escape` | Deselect the current cell |

**Win/loss conditions:** the game ends in a win when every cell matches the solution. It ends in a loss after 3 incorrect entries (`maxMistakes`).
