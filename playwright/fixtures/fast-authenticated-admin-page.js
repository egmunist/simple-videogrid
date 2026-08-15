// Logs in via the API directly instead of the UI form — for admin tests
// that don't exercise the login flow itself.
export const fastAuthenticatedAdminPageFixture = {
    fastAuthenticatedAdminPage: async ({ page, testAdmin }, use) => {
        await page.request.post('/api/login', {
            data: { email: testAdmin.email, password: testAdmin.password },
        });
        await page.goto('/');
        await use(page);
    },
};
