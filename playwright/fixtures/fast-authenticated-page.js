// Logs in via the API directly instead of the UI form — for tests that
// exercise the grid/admin/timing panel rather than login itself.
export const fastAuthenticatedPageFixture = {
    fastAuthenticatedPage: async ({ page, testUser }, use) => {
        await page.request.post('/api/login', {
            data: { email: testUser.email, password: testUser.password },
        });
        await page.goto('/');
        await use(page);
    },
};
