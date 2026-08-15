import { test, expect } from '../fixtures/index.js';
import { AdminPanel } from '../pages/AdminPanel.js';

test.describe('Admin panel', () => {
    test('non-admin is redirected away from /admin.html', async ({ authenticatedPage }) => {
        await authenticatedPage.goto('/admin.html');
        await authenticatedPage.waitForURL(url => !url.href.includes('admin.html'));
        expect(authenticatedPage.url()).not.toContain('admin.html');
    });

    test('admin panel button is hidden for a regular user', async ({ authenticatedPage }) => {
        await expect(authenticatedPage.locator('#btn-admin-panel')).toBeHidden();
    });

    test('admin panel button is visible for an admin and navigates to /admin.html', async ({ authenticatedAdminPage }) => {
        const btn = authenticatedAdminPage.locator('#btn-admin-panel');
        await expect(btn).toBeVisible();
        await btn.click();
        await authenticatedAdminPage.waitForURL(url => url.href.includes('admin.html'));
    });

    test('admin can toggle the registration setting', async ({ authenticatedAdminPage, db }) => {
        const admin = new AdminPanel(authenticatedAdminPage);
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

    test('admin can create, disable and delete a user', async ({ authenticatedAdminPage, db }) => {
        const admin = new AdminPanel(authenticatedAdminPage);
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

    test('admin cannot disable or delete their own account', async ({ authenticatedAdminPage, testAdmin }) => {
        const admin = new AdminPanel(authenticatedAdminPage);
        await admin.goto();

        const row = admin.row(testAdmin.email);
        await expect(row.locator('.btn-toggle-disable')).toBeDisabled();
        await expect(row.locator('.btn-delete-user')).toBeDisabled();
    });
});
