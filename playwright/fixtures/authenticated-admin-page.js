export const authenticatedAdminPageFixture = {
    authenticatedAdminPage: async ({ page, testAdmin }, use) => {
        await page.goto('/login.html');
        await page.locator('#email').fill(testAdmin.email);
        await page.locator('#password').fill(testAdmin.password);
        await page.locator('#btn-login').click();
        await page.waitForURL(url => !url.href.includes('login'));
        await use(page);
    },
};
