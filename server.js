if (process.env.NODE_ENV !== 'production') require('dotenv').config();
const express      = require('express');
const path         = require('path');
const cookieParser = require('cookie-parser');
const bcrypt       = require('bcryptjs');
const jwt          = require('jsonwebtoken');
const { Pool }     = require('pg');
const helmet       = require('helmet');
const rateLimit    = require('express-rate-limit');

const app  = express();
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 10,
});

const JWT_SECRET  = process.env.JWT_SECRET;
const COOKIE_NAME = 'scv_auth';
const COOKIE_OPTS = {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge:   7 * 24 * 60 * 60 * 1000, // 7 days
};

// Dummy hash used when a user is not found — ensures bcrypt always runs
// so response time is constant regardless of whether the email exists.
const DUMMY_HASH = '$2a$12$iqfkjRan2rQUCMnhTEHNMOKCdFVk9T8ktzrfKwlNtqzVx2TJpZq3i';

const PASSWORD_MAX = 72; // bcrypt truncates at 72 bytes

// ─── Security headers ────────────────────────────────────────────────────────
app.disable('x-powered-by');
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc:  ["'self'"],
            scriptSrc:   ["'self'", 'https://unpkg.com', "'unsafe-inline'"],
            styleSrc:    ["'self'", 'https://fonts.googleapis.com', "'unsafe-inline'"],
            fontSrc:     ['https://fonts.gstatic.com'],
            frameSrc:    ["'self'", 'https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https:'],
            connectSrc:  ["'self'", 'https://noembed.com', 'https://unpkg.com'],
            imgSrc:      ["'self'", 'data:'],
            objectSrc:   ["'none'"],
            baseUri:     ["'self'"],
        },
    },
    hsts: { maxAge: 63072000, includeSubDomains: true, preload: true },
}));

// ─── Rate limiting ────────────────────────────────────────────────────────────
// FIX: brute force — max 10 login attempts per 15 min per IP
const loginLimiter = rateLimit({
    windowMs:         15 * 60 * 1000,
    max:              10,
    standardHeaders:  true,
    legacyHeaders:    false,
    message:          { error: 'Too many login attempts. Please wait 15 minutes.' },
    skipSuccessfulRequests: true,
});

app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());

// ─── Helpers ─────────────────────────────────────────────────────────────────

// FIX: open redirect — only allow same-origin paths
function isSafeRedirect(url) {
    if (!url) return false;
    // Must be a relative path starting with /  and not //  (protocol-relative)
    return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//');
}

// ─── Auth middleware ────────────────────────────────────────────────────────
function requireAuth(req, res, next) {
    const token = req.cookies[COOKIE_NAME];
    if (!token) {
        const dest = isSafeRedirect(req.originalUrl) ? req.originalUrl : '/';
        return res.redirect(`/login.html?redirect=${encodeURIComponent(dest)}`);
    }
    try {
        req.user = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
        next();
    } catch {
        res.clearCookie(COOKIE_NAME);
        res.redirect('/login.html');
    }
}

// ─── API: login ─────────────────────────────────────────────────────────────
app.post('/api/login', loginLimiter, async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }

    // FIX: bcrypt DoS — reject passwords over 72 chars before they hit bcrypt
    if (typeof password !== 'string' || password.length > PASSWORD_MAX) {
        return res.status(400).json({ error: 'Invalid credentials.' });
    }

    try {
        const result = await pool.query(
            'SELECT id, email, password_hash FROM users WHERE email = $1',
            [email.toLowerCase().trim()]
        );
        const user = result.rows[0];

        // FIX: timing attack — always run bcrypt so response time is constant
        const hashToCompare = user ? user.password_hash : DUMMY_HASH;
        const valid = await bcrypt.compare(password, hashToCompare);

        if (!user || !valid) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        // FIX: explicit algorithm prevents algorithm-confusion attacks
        const token = jwt.sign(
            { id: user.id, email: user.email },
            JWT_SECRET,
            { expiresIn: '7d', algorithm: 'HS256' }
        );
        res.cookie(COOKIE_NAME, token, COOKIE_OPTS);
        res.json({ ok: true });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Server error. Please try again.' });
    }
});

// ─── API: logout ─────────────────────────────────────────────────────────────
app.post('/api/logout', (req, res) => {
    res.clearCookie(COOKIE_NAME);
    res.redirect('/login.html');
});

// ─── API: grid persistence ───────────────────────────────────────────────────
app.get('/api/grid', requireAuth, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT slots_json FROM user_grids WHERE user_id = $1',
            [req.user.id]
        );
        const stored = result.rows[0]?.slots_json ?? null;
        if (!stored) return res.json({ slots: null, columns: 2 });
        // support old format (plain array) and new format ({ slots, columns })
        if (Array.isArray(stored)) return res.json({ slots: stored, columns: 2 });
        res.json({ slots: stored.slots ?? null, columns: stored.columns ?? 2 });
    } catch (err) {
        console.error('Grid load error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

app.put('/api/grid', requireAuth, async (req, res) => {
    const { slots, columns } = req.body;
    if (!Array.isArray(slots)) return res.status(400).json({ error: 'Invalid slots.' });
    const payload = { slots, columns: typeof columns === 'number' ? columns : 2 };
    try {
        await pool.query(
            `INSERT INTO user_grids (user_id, slots_json, updated_at)
             VALUES ($1, $2, NOW())
             ON CONFLICT (user_id) DO UPDATE SET slots_json = $2, updated_at = NOW()`,
            [req.user.id, JSON.stringify(payload)]
        );
        res.json({ ok: true });
    } catch (err) {
        console.error('Grid save error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

// ─── API: current session ────────────────────────────────────────────────────
app.get('/api/me', (req, res) => {
    const token = req.cookies[COOKIE_NAME];
    if (!token) return res.status(401).json({ error: 'Not authenticated' });
    try {
        const user = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
        res.json({ email: user.email });
    } catch {
        res.status(401).json({ error: 'Invalid session' });
    }
});

// ─── Protected app page ──────────────────────────────────────────────────────
app.get(['/', '/index.html'], requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ─── Static files (login page, css, js, assets) ─────────────────────────────
app.use(express.static(__dirname, { index: false }));

// ─── Fallback ────────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).send('Not found'));

// ─── Start ───────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

async function initDb() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id            SERIAL PRIMARY KEY,
            email         TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at    TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS user_grids (
            user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            slots_json JSONB       NOT NULL DEFAULT '[]',
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    console.log('DB schema ready');
}

initDb()
    .then(() => app.listen(PORT, () => console.log(`SleepyCatViewer running on :${PORT}`)))
    .catch(err => { console.error('DB init failed:', err); process.exit(1); });
