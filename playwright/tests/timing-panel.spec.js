import { test, expect } from '../fixtures/index.js';
import { TimingPanel } from '../pages/TimingPanel.js';

test.describe('Live Timing panel', () => {
    test('rejects non-URL input and leaves the iframe untouched', async ({ authenticatedPage }) => {
        const timing = new TimingPanel(authenticatedPage);
        const srcBefore = await timing.getIframeSrc();

        await timing.load('npm run db:create-user foo@bar.com pass');

        await timing.expectToastVisible('valid URL');
        expect(await timing.getIframeSrc()).toBe(srcBefore);
    });

    test('does not persist invalid input to localStorage', async ({ authenticatedPage }) => {
        const timing = new TimingPanel(authenticatedPage);

        await timing.load('npm run db:create-user foo@bar.com pass');

        expect(await timing.getStoredUrl()).toBeNull();
    });

    test('self-heals a previously persisted invalid URL on load', async ({ authenticatedPage }) => {
        const timing = new TimingPanel(authenticatedPage);

        await timing.setStoredUrl('npm run db:create-user foo@bar.com pass');
        await authenticatedPage.reload();

        expect(await timing.getStoredUrl()).toBeNull();
        expect(await timing.getIframeSrc()).toContain('livetiming.fiawec.com');
    });

    test('rewrites a YouTube watch URL to the nocookie embed URL', async ({ authenticatedPage }) => {
        const timing = new TimingPanel(authenticatedPage);

        await timing.load('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

        expect(await timing.getIframeSrc()).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
    });

    test('loads and persists a valid URL', async ({ authenticatedPage }) => {
        const timing = new TimingPanel(authenticatedPage);
        const url = 'https://example.com/timing';

        await timing.load(url);

        expect(await timing.getIframeSrc()).toBe(url);
        expect(await timing.getStoredUrl()).toBe(url);
    });

    test('external-link button is visible and opens the current URL', async ({ authenticatedPage, context }) => {
        const timing = new TimingPanel(authenticatedPage);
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
