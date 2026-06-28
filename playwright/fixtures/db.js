import pg from 'pg';

export const dbFixture = {
    db: [async ({}, use) => {
        const pool = new pg.Pool({
            connectionString: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/sleepycatviewer',
            ssl: process.env.DATABASE_URL?.includes('render.com') ? { rejectUnauthorized: false } : false,
        });
        await use(pool);
        await pool.end();
    }, { scope: 'worker' }],
};
