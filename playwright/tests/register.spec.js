import { test, expect } from '../fixtures/index.js';
import { LoginPage } from '../pages/LoginPage.js';
import { RegisterModal } from '../pages/RegisterModal.js';

async function setRegisterEnabled(db, enabled) {
    await db.query(
        `INSERT INTO app_settings (key, value) VALUES ('register_enabled', $1)
         ON CONFLICT (key) DO UPDATE SET value = $1`,
        [String(enabled)]
    );
}

test.describe('Registration', () => {
    test.afterEach(async ({ db }) => {
        await setRegisterEnabled(db, false);
    });

    test('register link is hidden when registration is disabled', async ({ page, db }) => {
        await setRegisterEnabled(db, false);
        const login = new LoginPage(page);
        const register = new RegisterModal(page);
        await login.goto();
        await register.expectHidden();
    });

    test('register link is visible and completes registration when enabled @smoke', async ({ page, db }) => {
        await setRegisterEnabled(db, true);
        const login = new LoginPage(page);
        const register = new RegisterModal(page);
        await login.goto();
        await register.expectVisible();
        await register.open();

        const email = `new-${Date.now()}@sleepycat.test`;
        await register.register(email, 'supersecret123');
        await login.expectRedirectedToGrid();

        const result = await db.query('SELECT role FROM users WHERE email = $1', [email]);
        expect(result.rows[0].role).toBe('user');

        await db.query('DELETE FROM users WHERE email = $1', [email]);
    });

    test('duplicate email shows an error', async ({ page, db, testUser }) => {
        await setRegisterEnabled(db, true);
        const login = new LoginPage(page);
        const register = new RegisterModal(page);
        await login.goto();
        await register.open();
        await register.register(testUser.email, 'supersecret123');
        await register.expectError('already registered');
    });

    test('mismatched passwords are rejected client-side', async ({ page, db }) => {
        await setRegisterEnabled(db, true);
        const login = new LoginPage(page);
        const register = new RegisterModal(page);
        await login.goto();
        await register.open();
        await register.register('mismatch@sleepycat.test', 'supersecret123', 'differentpass');
        await register.expectError('do not match');
    });

    test('server rejects registration when disabled, even via direct API call', async ({ page, db }) => {
        await setRegisterEnabled(db, false);
        const res = await page.request.post('/api/register', {
            data: { email: 'bypass@sleepycat.test', password: 'supersecret123' },
        });
        expect(res.status()).toBe(403);

        const result = await db.query('SELECT id FROM users WHERE email = $1', ['bypass@sleepycat.test']);
        expect(result.rows).toHaveLength(0);
    });
});
