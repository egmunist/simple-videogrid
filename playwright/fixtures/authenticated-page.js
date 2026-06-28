export const authenticatedPageFixture = {
    authenticatedPage: async ({ page, testUser }, use) => {
        await page.goto('/login.html');
        await page.locator('#email').fill(testUser.email);
        await page.locator('#password').fill(testUser.password);
        await page.locator('#btn-login').click();
        await page.waitForURL(url => !url.href.includes('login'));
        await use(page);
    },
};
