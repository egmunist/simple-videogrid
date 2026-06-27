# Deploying to Render

## Prerequisites

- Code pushed to GitHub (`egmunist/simple-videogrid`)
- [Render](https://render.com) account

---

## 1. Deploy via Blueprint

The `render.yaml` file configures everything automatically.

1. In Render dashboard → **New → Blueprint**
2. Connect your GitHub repo
3. Render creates both:
   - **Web service** — Node.js, runs `node server.js`
   - **Postgres database** — `sleepycatviewer-db`
   - `JWT_SECRET` is auto-generated
   - `DATABASE_URL` is auto-wired from the database
4. Click **Apply** and wait for the first deploy (~2-3 min)

---

## 2. Initialize the database schema

Once deployed, go to your **web service → Shell tab** and run:

```bash
node -e "
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
pool.query(\`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS user_grids (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    slots_json JSONB NOT NULL DEFAULT '[]',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
\`).then(() => { console.log('Schema OK'); pool.end(); }).catch(e => { console.error(e); pool.end(); });
"
```

> Alternatively: go to **Database → Shell** tab and paste the contents of `db/init.sql` directly.

---

## 3. Create a user

In the web service **Shell tab**:

```bash
node scripts/add-user.js your@email.com yourpassword
```

---

## 4. Open the app

Your live URL will be `https://sleepycatviewer.onrender.com`.  
It redirects to `/login.html` — log in with the credentials from step 3.

---

## Notes

- **Free tier web service** spins down after 15 min of inactivity (~30s wake-up on next request)
- **Free tier Postgres** expires after 90 days — recreate or upgrade before then
- To add more users later, repeat step 3 from the Shell tab
