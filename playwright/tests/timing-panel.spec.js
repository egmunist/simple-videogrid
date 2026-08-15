import { test, expect } from '../fixtures/index.js';
import { TimingPanel } from '../pages/TimingPanel.js';
import { faker } from '@faker-js/faker';
import bcrypt from 'bcryptjs';

test.describe('Live Timing panel', () => {
    test('rejects non-URL input and leaves the iframe untouched', async ({ fastAuthenticatedPage }) => {
        const timing = new TimingPanel(fastAuthenticatedPage);
        const srcBefore = await timing.getIframeSrc();

        await timing.load('npm run db:create-user foo@bar.com pass');

        await timing.expectToastVisible('valid URL');
        expect(await timing.getIframeSrc()).toBe(srcBefore);
    });

    test('does not persist invalid input to localStorage', async ({ fastAuthenticatedPage }) => {
        const timing = new TimingPanel(fastAuthenticatedPage);

        await timing.load('npm run db:create-user foo@bar.com pass');

        expect(await timing.getStoredUrl()).toBeNull();
    });

    test('self-heals a previously persisted invalid URL on load', async ({ fastAuthenticatedPage }) => {
        const timing = new TimingPanel(fastAuthenticatedPage);

        await timing.setStoredUrl('npm run db:create-user foo@bar.com pass');
        await fastAuthenticatedPage.reload();

        expect(await timing.getStoredUrl()).toBeNull();
        expect(await timing.getIframeSrc()).toContain('livetiming.fiawec.com');
    });

    test('rewrites a YouTube watch URL to the nocookie embed URL', async ({ fastAuthenticatedPage }) => {
        const timing = new TimingPanel(fastAuthenticatedPage);

        await timing.load('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

        expect(await timing.getIframeSrc()).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
    });

    test('loads and persists a valid URL @smoke', async ({ fastAuthenticatedPage }) => {
        const timing = new TimingPanel(fastAuthenticatedPage);
        const url = 'https://example.com/timing';

        await timing.load(url);

        expect(await timing.getIframeSrc()).toBe(url);
        expect(await timing.getStoredUrl()).toBe(url);
    });

    test('a saved URL does not leak to a different user in the same browser', async ({ page, testUser, db }) => {
        const otherEmail = faker.internet.email({ provider: 'sleepycat.test' }).toLowerCase();
        const otherPassword = faker.internet.password({ length: 16 });
        const hash = await bcrypt.hash(otherPassword, 12);
        await db.query('INSERT INTO users (email, password_hash) VALUES ($1, $2)', [otherEmail, hash]);

        try {
            await page.goto('/login.html');
            await page.locator('#email').fill(testUser.email);
            await page.locator('#password').fill(testUser.password);
            await page.locator('#btn-login').click();
            await page.waitForURL(url => !url.href.includes('login'));

            const timing = new TimingPanel(page);
            const url = 'https://example.com/timing-user-one';
            await timing.load(url);
            expect(await timing.getIframeSrc()).toBe(url);

            // Log out and back in as a different user, same browser context
            await page.locator('#btn-logout').click();
            await page.waitForURL(/login\.html/);
            await page.locator('#email').fill(otherEmail);
            await page.locator('#password').fill(otherPassword);
            await page.locator('#btn-login').click();
            await page.waitForURL(url2 => !url2.href.includes('login'));

            const timingAsOther = new TimingPanel(page);
            expect(await timingAsOther.getIframeSrc()).not.toBe(url);
            expect(await timingAsOther.getIframeSrc()).toContain('livetiming.fiawec.com');
        } finally {
            await db.query('DELETE FROM users WHERE email = $1', [otherEmail]);
        }
    });

    test('external-link button is visible and opens the current URL', async ({ fastAuthenticatedPage, context }) => {
        const timing = new TimingPanel(fastAuthenticatedPage);
        const url = 'https://example.com/timing';

        await timing.load(url);
        await expect(timing.externalBtn).toBeVisible();

        const [newPage] = await Promise.all([
            context.waitForEvent('page'),
            timing.externalBtn.click(),
        ]);
        await newPage.waitForLoadState('domcontentloaded');
        expect(newPage.url()).toBe(url);
        await newPage.close();
    });
});
