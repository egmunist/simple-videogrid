import { test, expect } from '../fixtures/index.js';
import { LoginPage } from '../pages/LoginPage.js';
import { GridPage }  from '../pages/GridPage.js';

test.describe('Authentication', () => {
    test('login page loads', async ({ page }) => {
        const login = new LoginPage(page);
        await login.goto();
        await expect(page).toHaveURL(/login\.html/);
        await expect(login.emailInput).toBeVisible();
        await expect(login.passwordInput).toBeVisible();
        await expect(login.submitBtn).toBeVisible();
    });

    test('shows error on wrong credentials', async ({ page }) => {
        const login = new LoginPage(page);
        await login.goto();
        await login.login('wrong@email.com', 'wrongpassword');
        await login.expectError('Invalid');
    });

    test('shows error on empty fields', async ({ page }) => {
        const login = new LoginPage(page);
        await login.goto();
        await login.submitBtn.click();
        await login.expectError('required');
    });

    test('logs in with valid credentials and redirects to grid @smoke', async ({ page, testUser }) => {
        const login = new LoginPage(page);
        await login.goto();
        await login.login(testUser.email, testUser.password);
        await login.expectRedirectedToGrid();
    });

    test('authenticated user sees the grid @smoke', async ({ authenticatedPage }) => {
        const grid = new GridPage(authenticatedPage);
        await expect(grid.columnButtons).toHaveCount(4);
        await grid.expectColumnActive(2);
    });

    test('unauthenticated user is redirected to login', async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL(/login\.html/);
    });

    test('protected pages are not served from bfcache after logout', async ({ authenticatedPage }) => {
        await authenticatedPage.locator('#btn-logout').click();
        await authenticatedPage.waitForURL(/login\.html/);
        await authenticatedPage.goBack();
        await expect(authenticatedPage).toHaveURL(/login\.html/);
    });
});
