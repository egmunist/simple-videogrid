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
// Test runs share one IP across parallel Playwright workers, so the real
// per-IP limiter would make workers trip each other's limit — skip it there.
const isTestEnv = process.env.NODE_ENV === 'test';

// FIX: brute force — max 10 login attempts per 15 min per IP
const loginLimiter = rateLimit({
    windowMs:         15 * 60 * 1000,
    max:              10,
    standardHeaders:  true,
    legacyHeaders:    false,
    message:          { error: 'Too many login attempts. Please wait 15 minutes.' },
    skipSuccessfulRequests: true,
    skip:             () => isTestEnv,
});

const registerLimiter = rateLimit({
    windowMs:         15 * 60 * 1000,
    max:              10,
    standardHeaders:  true,
    legacyHeaders:    false,
    message:          { error: 'Too many attempts. Please wait 15 minutes.' },
    skip:             () => isTestEnv,
});

const PASSWORD_MIN = 8;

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
async function requireAuth(req, res, next) {
    // Prevent bfcache/disk-cache from serving an authenticated page after logout
    // (e.g. hitting the browser Back button would otherwise show stale protected content).
    res.set('Cache-Control', 'no-store');
    const token = req.cookies[COOKIE_NAME];
    if (!token) {
        const dest = isSafeRedirect(req.originalUrl) ? req.originalUrl : '/';
        return res.redirect(`/login.html?redirect=${encodeURIComponent(dest)}`);
    }
    try {
        req.user = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
        // Re-check disabled status on every request so a revoked account is
        // locked out immediately instead of waiting for the JWT to expire.
        const result = await pool.query('SELECT disabled FROM users WHERE id = $1', [req.user.id]);
        if (!result.rows[0] || result.rows[0].disabled) {
            res.clearCookie(COOKIE_NAME);
            return res.redirect('/login.html');
        }
        next();
    } catch {
        res.clearCookie(COOKIE_NAME);
        res.redirect('/login.html');
    }
}

function requireAdmin(req, res, next) {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden.' });
    next();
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
            'SELECT id, email, password_hash, role, disabled FROM users WHERE email = $1',
            [email.toLowerCase().trim()]
        );
        const user = result.rows[0];

        // FIX: timing attack — always run bcrypt so response time is constant
        const hashToCompare = user ? user.password_hash : DUMMY_HASH;
        const valid = await bcrypt.compare(password, hashToCompare);

        if (!user || !valid) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        if (user.disabled) {
            return res.status(401).json({ error: 'Account disabled.' });
        }

        // FIX: explicit algorithm prevents algorithm-confusion attacks
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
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

// ─── API: registration ───────────────────────────────────────────────────────
app.get('/api/register-status', async (req, res) => {
    try {
        const result = await pool.query("SELECT value FROM app_settings WHERE key = 'register_enabled'");
        res.json({ enabled: result.rows[0]?.value === 'true' });
    } catch (err) {
        console.error('Register status error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

app.post('/api/register', registerLimiter, async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }
    if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
        return res.status(400).json({ error: `Password must be ${PASSWORD_MIN}-${PASSWORD_MAX} characters.` });
    }

    try {
        const setting = await pool.query("SELECT value FROM app_settings WHERE key = 'register_enabled'");
        if (setting.rows[0]?.value !== 'true') {
            return res.status(403).json({ error: 'Registration is currently disabled.' });
        }

        const hash = await bcrypt.hash(password, 12);
        const result = await pool.query(
            `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'user')
             RETURNING id, email, role`,
            [email.toLowerCase().trim(), hash]
        );
        const user = result.rows[0];

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d', algorithm: 'HS256' }
        );
        res.cookie(COOKIE_NAME, token, COOKIE_OPTS);
        res.json({ ok: true });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'Email already registered.' });
        }
        console.error('Register error:', err);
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
        res.json({ email: user.email, role: user.role });
    } catch {
        res.status(401).json({ error: 'Invalid session' });
    }
});

// ─── API: admin — user management ────────────────────────────────────────────
app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, email, role, disabled, created_at FROM users ORDER BY created_at ASC'
        );
        res.json({ users: result.rows });
    } catch (err) {
        console.error('Admin list users error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
    const { email, password } = req.body;
    const role = req.body.role === 'admin' ? 'admin' : 'user';

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }
    if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
        return res.status(400).json({ error: `Password must be ${PASSWORD_MIN}-${PASSWORD_MAX} characters.` });
    }

    try {
        const hash = await bcrypt.hash(password, 12);
        const result = await pool.query(
            `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)
             RETURNING id, email, role, disabled, created_at`,
            [email.toLowerCase().trim(), hash, role]
        );
        res.json({ user: result.rows[0] });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'Email already registered.' });
        }
        console.error('Admin create user error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

app.put('/api/admin/users/:id/password', requireAuth, requireAdmin, async (req, res) => {
    const { password } = req.body;
    if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
        return res.status(400).json({ error: `Password must be ${PASSWORD_MIN}-${PASSWORD_MAX} characters.` });
    }
    try {
        const hash = await bcrypt.hash(password, 12);
        await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.params.id]);
        res.json({ ok: true });
    } catch (err) {
        console.error('Admin change password error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

app.put('/api/admin/users/:id/disable', requireAuth, requireAdmin, async (req, res) => {
    const targetId = parseInt(req.params.id, 10);
    if (targetId === req.user.id) {
        return res.status(400).json({ error: 'Cannot disable your own account.' });
    }
    const { disabled } = req.body;
    if (typeof disabled !== 'boolean') {
        return res.status(400).json({ error: 'Invalid disabled value.' });
    }
    try {
        await pool.query('UPDATE users SET disabled = $1 WHERE id = $2', [disabled, targetId]);
        res.json({ ok: true });
    } catch (err) {
        console.error('Admin disable user error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
    const targetId = parseInt(req.params.id, 10);
    if (targetId === req.user.id) {
        return res.status(400).json({ error: 'Cannot delete your own account.' });
    }
    try {
        await pool.query('DELETE FROM users WHERE id = $1', [targetId]);
        res.json({ ok: true });
    } catch (err) {
        console.error('Admin delete user error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

// ─── API: admin — settings ───────────────────────────────────────────────────
app.get('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
    try {
        const result = await pool.query("SELECT value FROM app_settings WHERE key = 'register_enabled'");
        res.json({ registerEnabled: result.rows[0]?.value === 'true' });
    } catch (err) {
        console.error('Admin get settings error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

app.put('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
    const { registerEnabled } = req.body;
    if (typeof registerEnabled !== 'boolean') {
        return res.status(400).json({ error: 'Invalid registerEnabled value.' });
    }
    try {
        await pool.query(
            `INSERT INTO app_settings (key, value) VALUES ('register_enabled', $1)
             ON CONFLICT (key) DO UPDATE SET value = $1`,
            [String(registerEnabled)]
        );
        res.json({ ok: true });
    } catch (err) {
        console.error('Admin update settings error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

// ─── Protected app page ──────────────────────────────────────────────────────
app.get(['/', '/index.html'], requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ─── Protected admin page ────────────────────────────────────────────────────
app.get('/admin.html', requireAuth, (req, res) => {
    if (req.user.role !== 'admin') return res.redirect('/');
    res.sendFile(path.join(__dirname, 'admin.html'));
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
        ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';
        ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled BOOLEAN NOT NULL DEFAULT false;
        CREATE TABLE IF NOT EXISTS app_settings (
            key   TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        INSERT INTO app_settings (key, value) VALUES ('register_enabled', 'false')
            ON CONFLICT (key) DO NOTHING;
    `);
    console.log('DB schema ready');
}

initDb()
    .then(() => app.listen(PORT, () => console.log(`SleepyCatViewer running on :${PORT}`)))
    .catch(err => { console.error('DB init failed:', err); process.exit(1); });
