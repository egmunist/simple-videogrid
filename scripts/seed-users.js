// Usage: node scripts/seed-users.js [userCount=5] [adminCount=2]
// Creates a batch of test accounts (both roles) directly in the DB.
// Run locally with DATABASE_URL set, or via Render's Shell tab.
require('dotenv').config();
const bcrypt   = require('bcryptjs');
const { Pool } = require('pg');

const userCount  = process.argv[2] === undefined ? 5 : parseInt(process.argv[2], 10);
const adminCount = process.argv[3] === undefined ? 2 : parseInt(process.argv[3], 10);
const PASSWORD   = 'seedpass123';
const RUN_ID     = Date.now();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL?.includes('render.com') ? { rejectUnauthorized: false } : false,
});

async function createUser(email, hash, role) {
    try {
        await pool.query(
            'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)',
            [email, hash, role]
        );
        console.log(`✓ [${role}] ${email}`);
    } catch (err) {
        if (err.code === '23505') console.error(`✗ [${role}] ${email} — already exists`);
        else console.error(`✗ [${role}] ${email} —`, err.message);
    }
}

(async () => {
    const hash = await bcrypt.hash(PASSWORD, 12);

    for (let i = 1; i <= userCount; i++) {
        await createUser(`user${i}-${RUN_ID}@seed.local`, hash, 'user');
    }
    for (let i = 1; i <= adminCount; i++) {
        await createUser(`admin${i}-${RUN_ID}@seed.local`, hash, 'admin');
    }

    console.log(`\nAll seeded accounts share the password: ${PASSWORD}`);
    await pool.end();
})();
