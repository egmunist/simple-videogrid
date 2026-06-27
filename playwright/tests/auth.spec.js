import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage.js';
import { GridPage }  from '../pages/GridPage.js';

const TEST_EMAIL    = process.env.TEST_USER_EMAIL    ?? 'test@sleepycat.dev';
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD ?? 'testpassword123';

test.describe('Authentication', () => {
    let login;

    test.beforeEach(async ({ page }) => {
        login = new LoginPage(page);
        await login.goto();
    });

    test('login page loads', async ({ page }) => {
        await expect(page).toHaveURL(/login\.html/);
        await expect(login.emailInput).toBeVisible();
        await expect(login.passwordInput).toBeVisible();
        await expect(login.submitBtn).toBeVisible();
    });

    test('shows error on wrong credentials', async () => {
        await login.login('wrong@email.com', 'wrongpassword');
        await login.expectError('Invalid');
    });

    test('shows error on empty fields', async () => {
        await login.submitBtn.click();
        await login.expectError('required');
    });

    test('logs in with valid credentials and redirects to grid', async () => {
        await login.login(TEST_EMAIL, TEST_PASSWORD);
        await login.expectRedirectedToGrid();
    });

    test('authenticated user sees the grid', async ({ page }) => {
        await login.login(TEST_EMAIL, TEST_PASSWORD);
        await login.expectRedirectedToGrid();

        const grid = new GridPage(page);
        await expect(grid.columnButtons).toHaveCount(4);
        await grid.expectColumnActive(2);
    });

    test('unauthenticated user is redirected to login', async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL(/login\.html/);
    });
});
