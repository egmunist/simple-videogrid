# CatWindowTV

Watch multiple YouTube streams simultaneously in a customizable video grid.

## Running locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

> No build step required — native ES modules, no bundler.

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
  utils.js          YouTube URL/ID parsing, postMessage helper (sendCommand)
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
| `.timing-panel` | Full-bleed FIA WEC live timing panel, collapsible. |
