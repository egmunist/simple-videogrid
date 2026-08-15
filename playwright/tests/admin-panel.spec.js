import { test, expect } from '../fixtures/index.js';
import { AdminPanel } from '../pages/AdminPanel.js';
import { LoginPage } from '../pages/LoginPage.js';

test.describe('Admin panel', () => {
    test('non-admin is redirected away from /admin.html', async ({ fastAuthenticatedPage }) => {
        await fastAuthenticatedPage.goto('/admin.html');
        await fastAuthenticatedPage.waitForURL(url => !url.href.includes('admin.html'));
        expect(fastAuthenticatedPage.url()).not.toContain('admin.html');
    });

    test('admin panel button is hidden for a regular user', async ({ fastAuthenticatedPage }) => {
        await expect(fastAuthenticatedPage.locator('#btn-admin-panel')).toBeHidden();
    });

    test('admin panel button is visible for an admin and navigates to /admin.html', async ({ fastAuthenticatedAdminPage }) => {
        const btn = fastAuthenticatedAdminPage.locator('#btn-admin-panel');
        await expect(btn).toBeVisible();
        await btn.click();
        await fastAuthenticatedAdminPage.waitForURL(url => url.href.includes('admin.html'));
    });

    test('admin panel is not served from bfcache after logout', async ({ fastAuthenticatedAdminPage }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();
        await fastAuthenticatedAdminPage.locator('#btn-logout').click();
        await fastAuthenticatedAdminPage.waitForURL(/login\.html/);
        await fastAuthenticatedAdminPage.goBack();
        await expect(fastAuthenticatedAdminPage).toHaveURL(/login\.html/);
    });

    test('admin can toggle the registration setting', async ({ fastAuthenticatedAdminPage, db }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        const before = await db.query("SELECT value FROM app_settings WHERE key = 'register_enabled'");
        const wasEnabled = before.rows[0]?.value === 'true';

        await admin.toggleRegistration();
        await admin.expectToastVisible();

        const after = await db.query("SELECT value FROM app_settings WHERE key = 'register_enabled'");
        expect(after.rows[0]?.value === 'true').toBe(!wasEnabled);

        // restore original state
        await db.query(
            `INSERT INTO app_settings (key, value) VALUES ('register_enabled', $1)
             ON CONFLICT (key) DO UPDATE SET value = $1`,
            [String(wasEnabled)]
        );
    });

    test('admin can create, disable and delete a user @smoke', async ({ fastAuthenticatedAdminPage, db }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        const email = `managed-${Date.now()}@sleepycat.test`;
        await admin.createUser(email, 'supersecret123');
        await admin.expectToastVisible('created');
        await expect(admin.row(email)).toBeVisible();

        await admin.disableUser(email);
        await admin.expectToastVisible('disabled');
        await expect(admin.row(email)).toContainText('Disabled');

        await admin.deleteUser(email);
        await admin.expectToastVisible('deleted');
        await expect(admin.row(email)).toHaveCount(0);

        const result = await db.query('SELECT id FROM users WHERE email = $1', [email]);
        expect(result.rows).toHaveLength(0);
    });

    test('admin can create a new user with the admin role', async ({ fastAuthenticatedAdminPage, db }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        const email = `newadmin-${Date.now()}@sleepycat.test`;
        await admin.createUser(email, 'supersecret123', 'admin');
        await admin.expectToastVisible('created');
        await expect(admin.row(email)).toContainText('admin');

        const result = await db.query('SELECT role FROM users WHERE email = $1', [email]);
        expect(result.rows[0].role).toBe('admin');

        await db.query('DELETE FROM users WHERE email = $1', [email]);
    });

    test('create-user role defaults to "user" when left unchanged', async ({ fastAuthenticatedAdminPage, db }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        const email = `defaultrole-${Date.now()}@sleepycat.test`;
        await admin.createUser(email, 'supersecret123');
        await admin.expectToastVisible('created');

        const result = await db.query('SELECT role FROM users WHERE email = $1', [email]);
        expect(result.rows[0].role).toBe('user');

        await db.query('DELETE FROM users WHERE email = $1', [email]);
    });

    test('admin cannot disable or delete their own account', async ({ fastAuthenticatedAdminPage, testAdmin }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        const row = admin.row(testAdmin.email);
        await expect(row.locator('.btn-toggle-disable')).toBeDisabled();
        await expect(row.locator('.btn-delete-user')).toBeDisabled();
    });

    test('admin can change a user\'s password and they can log in with it', async ({ fastAuthenticatedAdminPage, page, testUser }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        await admin.changePassword(testUser.email, 'brandnewpass123');
        await admin.expectToastVisible('updated');

        const login = new LoginPage(page);
        await login.goto();
        await login.login(testUser.email, 'brandnewpass123');
        await login.expectRedirectedToGrid();
    });

    test('creating a user with a duplicate email shows an error', async ({ fastAuthenticatedAdminPage, testUser }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        await admin.createUser(testUser.email, 'supersecret123');
        await admin.expectToastVisible('already registered');
    });

    test('a disabled user is logged out immediately on their next request', async ({ browser, fastAuthenticatedAdminPage, testUser }) => {
        const admin = new AdminPanel(fastAuthenticatedAdminPage);
        await admin.goto();

        const userContext = await browser.newContext();
        const userPage = await userContext.newPage();
        const login = new LoginPage(userPage);
        await login.goto();
        await login.login(testUser.email, testUser.password);
        await login.expectRedirectedToGrid();

        await admin.disableUser(testUser.email);
        await admin.expectToastVisible('disabled');

        await userPage.goto('/');
        await userPage.waitForURL(url => url.href.includes('login'));

        await userContext.close();
    });

    test('non-admin API requests to /api/admin/users are rejected', async ({ fastAuthenticatedPage }) => {
        const res = await fastAuthenticatedPage.request.get('/api/admin/users');
        expect(res.status()).toBe(403);
    });

    test('unauthenticated API requests to /api/admin/users are rejected', async ({ page }) => {
        const res = await page.request.get('/api/admin/users', { maxRedirects: 0 });
        expect(res.status()).toBe(302);
        expect(res.headers().location).toContain('login');
    });

    test('server rejects self-disable and self-delete even via direct API call', async ({ fastAuthenticatedAdminPage, testAdmin, db }) => {
        const idResult = await db.query('SELECT id FROM users WHERE email = $1', [testAdmin.email]);
        const id = idResult.rows[0].id;

        const disableRes = await fastAuthenticatedAdminPage.request.put(`/api/admin/users/${id}/disable`, {
            data: { disabled: true },
        });
        expect(disableRes.status()).toBe(400);

        const deleteRes = await fastAuthenticatedAdminPage.request.delete(`/api/admin/users/${id}`);
        expect(deleteRes.status()).toBe(400);
    });

    test('arbitrary role values sent via direct API call fall back to "user"', async ({ fastAuthenticatedAdminPage, db }) => {
        const email = `roleinject-${Date.now()}@sleepycat.test`;
        const res = await fastAuthenticatedAdminPage.request.post('/api/admin/users', {
            data: { email, password: 'supersecret123', role: 'superadmin' },
        });
        expect(res.ok()).toBeTruthy();

        const result = await db.query('SELECT role FROM users WHERE email = $1', [email]);
        expect(result.rows[0].role).toBe('user');

        await db.query('DELETE FROM users WHERE email = $1', [email]);
    });
});
