# SleepyCatViewer

Watch multiple videos simultaneously in a customizable video grid.

## Setup

**1. Install dependencies:**
```bash
npm install
```

**2. Start Postgres and create the database:**
```bash
brew services start postgresql@16
psql postgres -c "CREATE DATABASE sleepycatviewer;"
cp .env.example .env
```

Edit `.env` with your database URL and a JWT secret:
```
DATABASE_URL=postgresql://emi@localhost:5432/sleepycatviewer
JWT_SECRET=your-secure-random-string-here
```

**3. Initialize schema and create a user:**
```bash
npm run db:init
npm run db:create-user your@email.com yourpassword
```

**4. Start the server:**
```bash
npm run dev
```

Open `http://localhost:3000`.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start server with watch mode |
| `npm run lint` | Lint all JS files |
| `npm run lint:fix` | Auto-fix lint errors |
| `npm test` | Run Playwright tests (headless) |
| `npm run test:ui` | Run Playwright tests with UI |
| `npm run db:init` | Initialize database schema |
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
  pages/GridPage.js     Page object model
  tests/                Playwright test specs
```
