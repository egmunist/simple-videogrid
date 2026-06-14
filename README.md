# SleepyCatViewer

Watch multiple videos simultaneously in a customizable video grid.

## Running locally

### Frontend only (no auth)

If you just want to test the UI without authentication:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

> No build step required — native ES modules, no bundler.

### Full stack (with auth & Postgres)

**1. Install and start Postgres:**
```bash
brew install postgresql@16
brew services start postgresql@16
```

**2. Create the database and copy env:**
```bash
psql postgres -c "CREATE DATABASE sleepycatviewer;"
cp .env.example .env
```

Edit `.env` — set `DATABASE_URL` to your local connection and update `JWT_SECRET` to a random string:
```
DATABASE_URL=postgresql://emi@localhost:5432/sleepycatviewer
JWT_SECRET=your-secure-random-string-here
```

**3. Install dependencies and set up git hooks:**
```bash
npm install
```

> `npm install` automatically sets up Husky via the `prepare` script — pre-commit linting is active from this point on.

**4. Initialize the database schema** (creates `users` and `user_grids` tables):
```bash
npm run db:init
```

> Re-run this after pulling changes that update `init.sql` — it uses `CREATE TABLE IF NOT EXISTS` so it's safe to run multiple times.

**5. Create a user:**
```bash
npm run db:create-user your@email.com yourpassword
```

**6. Start the server:**
```bash
npm run dev
```

Open `http://localhost:3000` and log in. Your video grid is saved per user in Postgres and restored on every login, across any device.

**Stop Postgres when done:**
```bash
brew services stop postgresql@16
```

## Code quality

**Lint all files:**
```bash
npm run lint
```

**Auto-fix lint errors:**
```bash
npm run lint:fix
```

**Pre-commit hook (Husky + lint-staged):**  
Installed automatically via `npm install`. Runs ESLint on staged `.js` files before every commit — the commit is blocked if lint fails.

**CI (GitHub Actions):**  
On every push and PR to `main`, the `lint` job runs first. The `deploy` job only triggers if lint passes, and only on pushes to `main` (not PRs).

## Project structure

```
index.html          Entry point & markup
styles.css          All styles (design tokens, layout, components)
js/
  app.js            Entry point: DOM queries, event wiring, render loop
  state.js          Slot state, localStorage persistence, URL sync (?v= param)
  grid.js           Grid DOM rendering, column calculation
  player.js         Per-slot iframe controls (play/pause, mute, volume, fullscreen, minimize)
  modal.js          URL input modal open/close/submit
  share.js          Share link generation and toast notifications
  utils.js          Video URL/ID parsing, postMessage helper (sendCommand)
```

## JS modules

| Module | Exports | Responsibility |
|---|---|---|
| `utils.js` | `extractYouTubeId`, `sendCommand` | Parses YouTube URLs/IDs from 6 URL formats. `sendCommand` wraps all iframe postMessage calls in a single consistent format. |
| `state.js` | `state`, `saveState`, `loadState` | Holds the `slots` array. Persists to `localStorage` and syncs the `?v=` URL param on every change. Handles legacy `?grid=` base64 URLs for backwards compatibility. |
| `share.js` | `showToast`, `generateShareLink` | Copies the current URL to clipboard and shows a toast. Toast also used by `modal.js` for validation errors. |
| `player.js` | `bindControls` | Attaches all event listeners for a loaded video slot: play/pause, mute/unmute, volume slider, reload, edit, fullscreen, minimize chevron. Uses `sendCommand` for all iframe communication. |
| `modal.js` | `initModal` | Wires the URL input form. Returns `{ open, close }`. Validates input with `extractYouTubeId` before calling back to `app.js`. |
| `grid.js` | `renderGrid` | Full grid DOM rebuild on every state change. Creates empty and video slot cards, calls `bindControls` per video slot, fetches video titles from noembed.com, calls `lucide.createIcons()` once after render. |
| `app.js` | — | Owns the central `render()` function. Queries all DOM elements, initializes modules, binds header controls and keyboard shortcuts, calls `loadState()` then `render()` on startup. |

## Frontend

### `index.html`
Semantic structure: `<header>`, `<main>`, `<footer>`. The video grid (`#video-grid`) is populated entirely by JS. The modal and toast are static elements toggled with CSS classes (`.active`, `.show`). Icons use [Lucide](https://lucide.dev/) loaded from CDN.

### `styles.css`
Built on a CSS custom properties design system defined in `:root`:

- **Colors** — `--bg-base`, `--bg-surface`, `--bg-modal`, `--bg-overlay`, `--bg-toast`, `--primary`, `--accent`, `--danger`, `--blue`, and their glow/hover variants
- **Typography** — Roboto via Google Fonts, `--text-main` / `--text-muted`
- **Spacing** — `--radius-sm/md/lg`, `--shadow-sm/md/lg`
- **Motion** — `--transition-fast` / `--transition-normal`. All animations respect `prefers-reduced-motion`.

Key components:
| Class | Purpose |
|---|---|
| `.video-slot` | Card wrapper. Hover lift disabled when `.slot-minimized` via `:not(.slot-minimized):hover`. |
| `.slot-content` | Flex column inside the card. Collapses to `flex: 0 0 auto` when minimized. |
| `.slot-bottom-bar` | Controls bar with minimize chevron, video title, and action buttons. |
| `.video-player` | `aspect-ratio: 16/9` container for the iframe. Hidden when slot is minimized. |
| `.modal-overlay` | Fixed overlay, toggled with `.active`. Card animates in with `translateY + scale`. |
| `.toast` | Fixed bottom notification, toggled with `.show`. Announced to screen readers via `aria-live="polite"`. |
| `.timing-panel` | live timing panel, collapsible. |
