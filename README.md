# SleepyCatViewer

Watch multiple videos simultaneously in a customizable video grid.

<img width="3228" height="1838" alt="image" src="https://github.com/user-attachments/assets/796121b0-e692-44c7-a2e4-c8cbb03a3441" />


## First-time setup

```bash
npm install
cp .env.example .env
```

Edit `.env`:
```
DATABASE_URL=postgresql://your_user@localhost:5432/sleepycatviewer
JWT_SECRET=any-random-string
```

```bash
psql postgres -c "CREATE DATABASE sleepycatviewer;"
npm run db:init
npm run db:create-user your@email.com yourpassword
```

## Running locally

```bash
brew services start postgresql@16
npm run dev
```

Open `http://localhost:3000` and log in.

```bash
brew services stop postgresql@16  # when done
```

**If port 3000 is already in use:**
```bash
lsof -ti :3000 | xargs kill
```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start server with watch mode |
| `npm run lint` | Lint all JS files |
| `npm run lint:fix` | Auto-fix lint errors |
| `npm test` | Run Playwright tests (headless) |
| `npm run test:ui` | Run Playwright tests with UI |
| `npm run db:init` | Initialize database schema via `$DATABASE_URL` |
| `npm run db:create-user` | Create a user |

## Project structure

```
index.html              Entry point & markup
js/
  app.js                DOM queries, event wiring, render loop
  state.js              Slot state, localStorage & URL sync
  grid.js               Grid DOM rendering
  player.js             Per-slot iframe controls
  modal.js              URL input modal
  share.js              Share link & toast notifications
  utils.js              URL parsing, postMessage helper
css/
  base.css              Design tokens, reset
  layout.css            Page layout
  grid.css              Grid & slot styles
  ui.css                Components (buttons, modal, toast)
playwright/
  pages/                Page object models
  tests/                Test specs
```
