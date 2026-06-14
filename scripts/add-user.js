// Usage: node scripts/add-user.js <email> <password>
// Run this locally with your DATABASE_URL set, or via Render's Shell tab
require('dotenv').config();
const bcrypt   = require('bcryptjs');
const { Pool } = require('pg');

const [,, email, password] = process.argv;
if (!email || !password) {
    console.error('Usage: node scripts/add-user.js <email> <password>');
    process.exit(1);
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL?.includes('render.com') ? { rejectUnauthorized: false } : false,
});

(async () => {
    try {
        const hash = await bcrypt.hash(password, 12);
        await pool.query(
            'INSERT INTO users (email, password_hash) VALUES ($1, $2)',
            [email.toLowerCase().trim(), hash]
        );
        console.log(`✓ User "${email}" created.`);
    } catch (err) {
        if (err.code === '23505') console.error('✗ That email already exists.');
        else console.error('✗ Error:', err.message);
    } finally {
        await pool.end();
    }
})();
