import { execSync } from 'child_process';

export default async function globalSetup() {
    const email    = process.env.TEST_USER_EMAIL    ?? 'test@sleepycat.dev';
    const password = process.env.TEST_USER_PASSWORD ?? 'testpassword123';

    console.log(`\n[setup] Creating test user: ${email}`);
    try {
        execSync(`node scripts/add-user.js ${email} ${password}`, { stdio: 'pipe' });
    } catch (err) {
        const output = err.stdout?.toString() ?? '' + err.stderr?.toString() ?? '';
        if (output.includes('already exists')) {
            console.log('[setup] User already exists, continuing.');
        } else {
            throw new Error(`[setup] Failed to create test user: ${output}`);
        }
    }
}
